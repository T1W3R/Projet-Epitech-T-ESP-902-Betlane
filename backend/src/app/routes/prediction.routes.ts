import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as predictionController from "../controllers/prediction.controller";

const router = Router();

// ========== PARIS / PRÉDICTIONS (contournent le RPC générique) — voir aussi race.routes.ts ==========

/**
 * @swagger
 * /api/user-predictions:
 *   post:
 *     summary: Save user prediction (winner, podium, top10)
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
 *                 format: uuid
 *               race_id:
 *                 type: string
 *               stage:
 *                 type: string
 *                 enum: [sprint_qualifying, sprint, qualifying, race]
 *                 default: race
 *               type:
 *                 type: string
 *                 enum: [winner, podium, top10]
 *               selections:
 *                 type: array
 *                 items:
 *                   type: string
 *               odds:
 *                 type: object
 *                 additionalProperties:
 *                   type: number
 *     responses:
 *       200:
 *         description: Saved prediction row
 *       400:
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 */
router.post("/user-predictions", authMiddleware, predictionController.saveUserPrediction);

/**
 * @swagger
 * /api/team-predictions:
 *   post:
 *     summary: Save team prediction (winner, podium, top10)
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
 *                 format: uuid
 *               race_id:
 *                 type: string
 *               stage:
 *                 type: string
 *                 enum: [sprint_qualifying, sprint, qualifying, race]
 *                 default: race
 *               type:
 *                 type: string
 *                 enum: [winner, podium, top10]
 *               selections:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Saved team prediction
 *       400:
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 */
router.post("/team-predictions", authMiddleware, predictionController.saveTeamPrediction);

/**
 * @swagger
 * /api/team-rankings:
 *   post:
 *     summary: Save team ranking list for a bet key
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
 *                 format: uuid
 *               bet_key:
 *                 type: string
 *               items:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Saved ranking
 *       400:
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 */
router.post("/team-rankings", authMiddleware, predictionController.saveTeamRanking);

/**
 * @swagger
 * /api/betlane-bets:
 *   post:
 *     summary: Replace Betlane slip (pending bets) for a race
 *     description: Deletes previous pending bets for this user/team/race/stage, then inserts the new list. At most one joker per slip.
 *     tags: [Betlane]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [team_id, race_id, bets]
 *             properties:
 *               team_id:
 *                 type: string
 *                 format: uuid
 *               race_id:
 *                 type: string
 *               stage:
 *                 type: string
 *                 enum: [sprint_qualifying, sprint, qualifying, race]
 *                 default: race
 *               bets:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [bet_type, prediction]
 *                   properties:
 *                     bet_type:
 *                       type: string
 *                       description: winner_exact, podium_exact_order, top5_driver, fastest_lap, etc.
 *                     prediction:
 *                       description: string, number, array, object or boolean depending on bet_type
 *                     joker:
 *                       type: boolean
 *                     all_in:
 *                       type: boolean
 *                     safe_bet:
 *                       type: boolean
 *     responses:
 *       200:
 *         description: ok and list of pending bet rows
 *       400:
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not a team member
 */
router.post("/betlane-bets", authMiddleware, predictionController.saveBetlaneBets);

export default router;
