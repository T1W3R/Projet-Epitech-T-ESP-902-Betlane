import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as dataController from "../controllers/data.controller";

const router = Router();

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
 */
router.get("/:table", authMiddleware, dataController.getTable);
router.post("/:table", authMiddleware, dataController.postTable);
router.put("/:table", authMiddleware, dataController.putTable);
router.patch("/:table", authMiddleware, dataController.patchTable);
router.delete("/:table", authMiddleware, dataController.deleteFromTable);

export default router;
