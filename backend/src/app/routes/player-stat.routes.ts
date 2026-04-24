import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as playerStatsController from "../controllers/player-stats.controller";

const router = Router();

/**
 * @swagger
 * /api/player-stats:
 *   get:
 *     summary: Statistiques du joueur connecté
 *     tags: [Stats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: team_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: season
 *         required: false
 *         schema:
 *           type: string
 */
router.get("/player-stats", authMiddleware, playerStatsController.getPlayerStats);

export default router;
