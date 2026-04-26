import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as betlaneResultsController from "../controllers/results.controller";

const router = Router();

/**
 * @swagger
 * /api/betlane-results/leaderboard:
 *   get:
 *     summary: Classement post-course Betlane pour une team sur une course
 *     tags: [Betlane]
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
 *         name: race_id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: stage
 *         required: false
 *         schema:
 *           type: string
 *           enum: [sprint_qualifying, sprint, qualifying, race]
 *           default: race
 */
router.get("/betlane-results/leaderboard", authMiddleware, betlaneResultsController.getBetlaneResultsLeaderboard);

/**
 * @swagger
 * /api/betlane-results/season-leaderboard:
 *   get:
 *     summary: Classement général de la saison pour une team (toutes courses cumulées)
 *     tags: [Betlane]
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
 *         description: Année de la saison (ex. "2026"). Si absent, toutes les courses sont incluses.
 *         schema:
 *           type: string
 */
router.get("/betlane-results/season-leaderboard", authMiddleware, betlaneResultsController.getSeasonLeaderboard);

/**
 * @swagger
 * /api/betlane-results/details:
 *   get:
 *     summary: Détail des paris Betlane réglés pour une team sur une course
 *     tags: [Betlane]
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
 *         name: race_id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: stage
 *         required: false
 *         schema:
 *           type: string
 *           enum: [sprint_qualifying, sprint, qualifying, race]
 *           default: race
 */
router.get("/betlane-results/details", authMiddleware, betlaneResultsController.getBetlaneResultsDetails);

export default router;
