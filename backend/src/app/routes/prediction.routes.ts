import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as predictionController from "../controllers/prediction.controller";

const router = Router();

/**
 * @swagger
 * /api/user-predictions:
 *   post:
 *     summary: Save a user prediction (winner, podium, top10)
 *     tags: [Predictions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [team_id, race_id, type, selections]
 *             properties:
 *               team_id:
 *                 type: string
 *               race_id:
 *                 type: string
 *               stage:
 *                 type: string
 *                 enum: [sprint_qualifying, sprint, qualifying, race]
 *               type:
 *                 type: string
 *                 enum: [winner, podium, top10]
 *               selections:
 *                 type: array
 *                 items:
 *                   type: string
 *               odds:
 *                 type: object
 *     responses:
 *       200:
 *         description: Prediction saved
 *       400:
 *         description: Validation error
 */
router.post("/user-predictions", authMiddleware, predictionController.saveUserPrediction);

/**
 * @swagger
 * /api/team-predictions:
 *   post:
 *     summary: Save a team prediction (winner, podium, top10)
 *     tags: [Predictions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [team_id, race_id, type, selections]
 *             properties:
 *               team_id:
 *                 type: string
 *               race_id:
 *                 type: string
 *               stage:
 *                 type: string
 *                 enum: [sprint_qualifying, sprint, qualifying, race]
 *               type:
 *                 type: string
 *                 enum: [winner, podium, top10]
 *               selections:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Team prediction saved
 *       400:
 *         description: Validation error
 */
router.post("/team-predictions", authMiddleware, predictionController.saveTeamPrediction);

/**
 * @swagger
 * /api/team-rankings:
 *   post:
 *     summary: Save a team ranking
 *     tags: [Predictions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [team_id, bet_key, items]
 *             properties:
 *               team_id:
 *                 type: string
 *               bet_key:
 *                 type: string
 *               items:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Ranking saved
 *       400:
 *         description: Validation error
 */
router.post("/team-rankings", authMiddleware, predictionController.saveTeamRanking);

export default router;
