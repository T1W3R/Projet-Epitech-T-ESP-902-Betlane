import express from "express";
import cors from "cors";
import path from "path";
import swaggerUi from "swagger-ui-express";

import { swaggerSpec } from "./app/utils/swagger";
import authRoutes from "./app/routes/auth.routes";
import dataRoutes from "./app/routes/data.routes";
import predictionRoutes from "./app/routes/prediction.routes";
import raceRoutes from "./app/routes/race.routes";
import rpcRoutes from "./app/routes/rpc.routes";
import uploadRoutes from "./app/routes/upload.routes";
import resultsRoutes from "./app/routes/results.routes";
import playerStatsRoutes from "./app/routes/player-stats.routes";

const app = express();

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Static files ────────────────────────────────────────────────────────────
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// ── Swagger ─────────────────────────────────────────────────────────────────
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// ── Routes ───────────────────────────────────────────────────────────────────
app.use("/auth", authRoutes);
app.use("/data", dataRoutes);
app.use("/api", predictionRoutes);
app.use("/race-results", raceRoutes);
app.use("/rpc", rpcRoutes);
app.use("/upload", uploadRoutes);
app.use("/results", resultsRoutes);
app.use("/stats", playerStatsRoutes);

// ── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});

export default app;
