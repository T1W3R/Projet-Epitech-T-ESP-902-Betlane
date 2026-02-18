import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";
import { Pool } from "pg";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import swaggerUi from "swagger-ui-express";
import swaggerJsdoc from "swagger-jsdoc";

const app = express();
app.use(cors());
app.use(express.json());

const UPLOADS_AUDIO_DIR = path.join(process.cwd(), "uploads", "audio");
const UPLOADS_IMAGE_DIR = path.join(process.cwd(), "uploads", "images");
[UPLOADS_AUDIO_DIR, UPLOADS_IMAGE_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});
const storageAudio = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_AUDIO_DIR),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname) || ".m4a"}`),
});
const storageImage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_IMAGE_DIR),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname) || ".jpg"}`),
});
const upload = multer({ storage: storageAudio, limits: { fileSize: 10 * 1024 * 1024 } });
const uploadImage = multer({ storage: storageImage, limits: { fileSize: 10 * 1024 * 1024 } });

const JWT_SECRET = process.env.JWT_SECRET || "f1mates-dev-secret-change-in-prod";

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432"),
  user: process.env.DB_USER || "f1mates",
  password: process.env.DB_PASSWORD || "f1mates",
  database: process.env.DB_NAME || "f1mates",
});

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "F1 Mates API",
      version: "1.0.0",
      description: "API backend for F1 Mates mobile application",
    },
    servers: [{ url: "http://localhost:3001" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        User: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            email: { type: "string", format: "email" },
            display_name: { type: "string", nullable: true },
            avatar_url: { type: "string", nullable: true },
            favorite_team: { type: "string", nullable: true },
          },
        },
        AuthResponse: {
          type: "object",
          properties: {
            user: { $ref: "#/components/schemas/User" },
            token: { type: "string" },
          },
        },
        Error: {
          type: "object",
          properties: {
            error: { type: "string" },
          },
        },
      },
    },
  },
  apis: [__filename],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
// Garantir que /upload/image apparaisse (swagger-jsdoc peut ne pas le parser)
if (!swaggerSpec.paths) swaggerSpec.paths = {};
swaggerSpec.paths["/upload/image"] = {
  post: {
    summary: "Upload an image file for chat",
    tags: ["Upload"],
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["image"],
            properties: {
              image: {
                type: "string",
                format: "binary",
                description: "Image file (jpg, png, etc.)",
              },
            },
          },
        },
      },
    },
    responses: {
      200: {
        description: "Upload successful, returns URL",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: { url: { type: "string" } },
            },
          },
        },
      },
      400: {
        description: "No file or upload error",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      401: { description: "Unauthorized" },
    },
  },
};
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Auth middleware
function authMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing token" });
  }
  try {
    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    (req as any).userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// ========== AUTH ROUTES ==========

/**
 * @swagger
 * /auth/signup:
 *   post:
 *     summary: Create a new user account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 6
 *     responses:
 *       200:
 *         description: Account created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Invalid input or email already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.post("/auth/signup", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password required" });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO auth.users (email, encrypted_password) VALUES ($1, $2) RETURNING id, email`,
      [email, hash]
    );
    const user = result.rows[0];
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
    
    const profile = await pool.query(`SELECT * FROM public.profiles WHERE id = $1`, [user.id]);
    
    res.json({ 
      user: { id: user.id, email: user.email, ...profile.rows[0] }, 
      token 
    });
  } catch (err: any) {
    if (err.code === "23505") {
      return res.status(400).json({ error: "Email already exists" });
    }
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /auth/signin:
 *   post:
 *     summary: Sign in to existing account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       401:
 *         description: Invalid credentials
 */
app.post("/auth/signin", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password required" });
  }
  try {
    const result = await pool.query(
      `SELECT id, email, encrypted_password FROM auth.users WHERE email = $1`,
      [email]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.encrypted_password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
    
    const profile = await pool.query(`SELECT * FROM public.profiles WHERE id = $1`, [user.id]);
    
    res.json({ 
      user: { id: user.id, email: user.email, ...profile.rows[0] }, 
      token 
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ========== RPC ROUTES ==========

/**
 * @swagger
 * /rpc/{functionName}:
 *   post:
 *     summary: Call a database stored procedure
 *     tags: [RPC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: functionName
 *         required: true
 *         schema:
 *           type: string
 *         description: Name of the stored procedure (create_team, save_prediction, place_bet, settle_market)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Function result
 *       401:
 *         description: Unauthorized
 */
app.post("/rpc/:functionName", authMiddleware, async (req, res) => {
  const { functionName } = req.params;
  const userId = (req as any).userId;
  
  // Use a dedicated client so SET persists for the function call
  const client = await pool.connect();
  
  try {
    // Set user context for auth.uid()
    await client.query(`SET app.current_user_id = '${userId}'`);
    
    const params = req.body;
    const paramKeys = Object.keys(params);
    
    let query: string;
    if (paramKeys.length === 0) {
      query = `SELECT * FROM public.${functionName}()`;
    } else {
      // Build function call with named parameters and inline escaped values
      const callParams = paramKeys.map((k) => {
        const val = params[k];
        if (val === null || val === undefined) {
          return `${k} => NULL`;
        } else if (typeof val === "boolean") {
          return `${k} => ${val}`;
        } else if (typeof val === "number") {
          return `${k} => ${val}`;
        } else if (Array.isArray(val) || (typeof val === "object" && val !== null)) {
          const escaped = JSON.stringify(val).replace(/'/g, "''");
          return `${k} => '${escaped}'::jsonb`;
        } else {
          const escaped = String(val).replace(/'/g, "''");
          return `${k} => '${escaped}'`;
        }
      }).join(", ");
      query = `SELECT * FROM public.${functionName}(${callParams})`;
    }
    
    console.log("RPC Query:", query);
    const result = await client.query(query);
    
    res.json(result.rows[0] || result.rows);
  } catch (err: any) {
    console.error("RPC Error:", err.message);
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// ========== UPLOAD ROUTES ==========

/**
 * @swagger
 * /upload/audio:
 *   post:
 *     summary: Upload an audio file for voice messages
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [audio]
 *             properties:
 *               audio:
 *                 type: string
 *                 format: binary
 *                 description: Audio file (m4a, mp3, etc.)
 *     responses:
 *       200:
 *         description: Upload successful, returns URL
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 url:
 *                   type: string
 *                   description: Public URL of the uploaded file
 *       400:
 *         description: No file or upload error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 */
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.post("/upload/audio", authMiddleware, (req, res, next) => {
  upload.single("audio")(req, res, (err: any) => {
    if (err) {
      console.error("Upload error:", err);
      return res.status(400).json({ error: err.message || "Erreur d'upload" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Aucun fichier audio reçu" });
    }
    const url = `/uploads/audio/${req.file.filename}`;
    res.json({ url });
  });
});

/**
 * @swagger
 * /upload/image:
 *   post:
 *     summary: Upload an image file for chat
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: Image file (jpg, png, etc.)
 *     responses:
 *       200:
 *         description: Upload successful, returns URL
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 url:
 *                   type: string
 *       400:
 *         description: No file or upload error
 *       401:
 *         description: Unauthorized
 */
app.post("/upload/image", authMiddleware, (req, res, next) => {
  uploadImage.single("image")(req, res, (err: any) => {
    if (err) {
      console.error("Upload image error:", err);
      return res.status(400).json({ error: err.message || "Erreur d'upload" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Aucun fichier image reçu" });
    }
    const url = `/uploads/images/${req.file.filename}`;
    res.json({ url });
  });
});

// ========== DATA ROUTES ==========

/**
 * @swagger
 * /data/{table}:
 *   get:
 *     summary: Query data from a table
 *     tags: [Data]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: table
 *         required: true
 *         schema:
 *           type: string
 *         description: Table name (profiles, teams, team_members, betting_markets, etc.)
 *       - in: query
 *         name: select
 *         schema:
 *           type: string
 *           default: "*"
 *       - in: query
 *         name: order
 *         schema:
 *           type: string
 *         description: "Format: column.asc or column.desc"
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: single
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: Query results
 *   post:
 *     summary: Insert data into a table
 *     tags: [Data]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: table
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               data:
 *                 type: object
 *     responses:
 *       200:
 *         description: Inserted row
 *   put:
 *     summary: Upsert data into a table
 *     tags: [Data]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: table
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               data:
 *                 type: object
 *     responses:
 *       200:
 *         description: Upserted row
 */
app.get("/data/:table", authMiddleware, async (req, res) => {
  const { table } = req.params;
  const userId = (req as any).userId;
  
  const client = await pool.connect();
  
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    
    const select = req.query.select || "*";
    const single = req.query.single === "true";
    
    const filters: string[] = [];
    const values: unknown[] = [];
    let valueIndex = 1;
    
    for (const [key, val] of Object.entries(req.query)) {
      if (key === "select" || key === "single" || key === "order" || key === "limit") continue;
      if (typeof val === "string" && val.includes(".")) {
        const [op, value] = val.split(".", 2);
        if (op === "eq") {
          filters.push(`${key} = $${valueIndex++}`);
          values.push(value);
        } else if (op === "in" && value.startsWith("(") && value.endsWith(")")) {
          // Handle in.(val1,val2,val3)
          const rawValues = value.slice(1, -1).split(",");
          // Create placeholders like ($1, $2, $3)
          const placeholders = rawValues.map(() => `$${valueIndex++}`).join(", ");
          filters.push(`${key} IN (${placeholders})`);
          values.push(...rawValues);
        }
      }
    }
    
    let query = `SELECT ${select} FROM public.${table}`;
    if (filters.length) query += ` WHERE ${filters.join(" AND ")}`;
    if (req.query.order) {
      const [col, dir] = (req.query.order as string).split(".");
      query += ` ORDER BY ${col} ${dir === "desc" ? "DESC" : "ASC"}`;
    }
    if (req.query.limit) query += ` LIMIT ${req.query.limit}`;
    
    const result = await client.query(query, values);
    res.json(single ? result.rows[0] || null : result.rows);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.post("/data/:table", authMiddleware, async (req, res) => {
  const { table } = req.params;
  const { data } = req.body;
  const userId = (req as any).userId;
  
  const client = await pool.connect();
  
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");
    
    const result = await client.query(
      `INSERT INTO public.${table} (${keys.join(", ")}) VALUES (${placeholders}) RETURNING *`,
      values
    );
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.put("/data/:table", authMiddleware, async (req, res) => {
  const { table } = req.params;
  const { data } = req.body;
  const userId = (req as any).userId;
  
  const client = await pool.connect();
  
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");
    const updates = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");
    
    const result = await client.query(
      `INSERT INTO public.${table} (${keys.join(", ")}) VALUES (${placeholders}) 
       ON CONFLICT (id) DO UPDATE SET ${updates} RETURNING *`,
      values
    );
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.patch("/data/:table", authMiddleware, async (req, res) => {
  const { table } = req.params;
  const { data, filters } = req.body || {};
  const userId = (req as any).userId;
  
  if (!data || !filters?.length) {
    return res.status(400).json({ error: "data and filters required" });
  }
  
  const client = await pool.connect();
  
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    
    const keys = Object.keys(data).filter((k) => k !== "id" && k !== "user_id" && k !== "team_id" && k !== "created_at");
    if (keys.length === 0) {
      return res.status(400).json({ error: "No updatable fields" });
    }
    
    const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");
    const values: unknown[] = keys.map((k) => data[k]);
    const whereParts: string[] = [];
    let idx = values.length + 1;
    for (const f of filters) {
      if (f.operator === "eq") {
        whereParts.push(`${f.column} = $${idx++}`);
        values.push(f.value);
      }
    }
    if (whereParts.length === 0) {
      return res.status(400).json({ error: "Invalid filters" });
    }
    
    if (table === "team_messages") {
      whereParts.push(`user_id = $${idx++}`);
      values.push(userId);
    }
    
    const result = await client.query(
      `UPDATE public.${table} SET ${setClause} WHERE ${whereParts.join(" AND ")} RETURNING *`,
      values
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Not found or forbidden" });
    }
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.delete("/data/:table", authMiddleware, async (req, res) => {
  const { table } = req.params;
  const { filters } = req.body || {};
  const userId = (req as any).userId;
  
  if (!filters?.length) {
    return res.status(400).json({ error: "filters required" });
  }
  
  const client = await pool.connect();
  
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    
    const whereParts: string[] = [];
    const values: unknown[] = [];
    let idx = 1;
    for (const f of filters) {
      if (f.operator === "eq") {
        whereParts.push(`${f.column} = $${idx++}`);
        values.push(f.value);
      }
    }
    if (whereParts.length === 0) {
      return res.status(400).json({ error: "Invalid filters" });
    }
    
    if (table === "team_messages") {
      whereParts.push(`user_id = $${idx++}`);
      values.push(userId);
    }
    
    const result = await client.query(
      `DELETE FROM public.${table} WHERE ${whereParts.join(" AND ")} RETURNING *`,
      values
    );
    res.json({ deleted: result.rowCount || 0 });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// ========== RACE RESULTS & SETTLEMENT ==========

/**
 * POST /race-results - Enregistrer les résultats réels d'une course
 * Body: { race_id, winner_id, top10_ids: ["id1","id2",...] }
 */
app.post("/race-results", authMiddleware, async (req, res) => {
  const { race_id, winner_id, top10_ids } = req.body;
  if (!race_id || !top10_ids || !Array.isArray(top10_ids)) {
    return res.status(400).json({ error: "race_id and top10_ids (array) required" });
  }
  try {
    await pool.query(
      `INSERT INTO public.race_results (race_id, winner_id, top10_ids, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (race_id) DO UPDATE SET
         winner_id = EXCLUDED.winner_id,
         top10_ids = EXCLUDED.top10_ids,
         updated_at = now()`,
      [race_id, winner_id || null, JSON.stringify(top10_ids)]
    );
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /race-results/:raceId/settle - Comparer les prédictions aux résultats et attribuer les points
 */
app.post("/race-results/:raceId/settle", authMiddleware, async (_req, res) => {
  const raceId = _req.params.raceId;
  try {
    await pool.query(`SELECT public.settle_team_predictions($1)`, [raceId]);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
