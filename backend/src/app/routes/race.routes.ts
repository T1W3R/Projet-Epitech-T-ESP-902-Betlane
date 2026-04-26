import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as predictionController from "../controllers/prediction.controller";

const router = Router();

// ========== RACE RESULTS & SETTLEMENT (Betlane + legacy team_predictions) ==========

/**
 * @swagger
 * /race-results:
 *   post:
 *     summary: Upsert official race results for a stage
 *     tags: [RaceResults]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [race_id, top10_ids]
 *             properties:
 *               race_id:
 *                 type: string
 *               stage:
 *                 type: string
 *                 enum: [sprint_qualifying, sprint, qualifying, race]
 *                 default: race
 *               winner_id:
 *                 type: string
 *                 nullable: true
 *               top10_ids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Ordered classification P1..P10 (extend via extras.full_classification)
 *               extras:
 *                 type: object
 *                 description: Betlane fields e.g. fastest_lap_driver_id, constructors_winner_id, safety_car, dnf_count, full_classification
 *                 additionalProperties: true
 *     responses:
 *       200:
 *         description: "{ ok: true }"
 *       400:
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 */
router.post("/", authMiddleware, predictionController.postRaceResult);

/**
 * @swagger
 * /race-results/{raceId}/settle:
 *   post:
 *     summary: Settle Betlane bets and optionally legacy team_predictions
 *     tags: [RaceResults]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: raceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: stage
 *         schema:
 *           type: string
 *           default: race
 *       - in: query
 *         name: dynamic_scoring
 *         schema:
 *           type: string
 *           enum: ["true", "false", "1", "0"]
 *         description: Apply pick-rate multiplier when true
 *       - in: query
 *         name: include_legacy_team
 *         schema:
 *           type: string
 *           default: "true"
 *         description: Set to 0 or false to skip settle_team_predictions
 *     responses:
 *       200:
 *         description: betlane_settled count and points_by_user map
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 betlane_settled:
 *                   type: integer
 *                 points_by_user:
 *                   type: object
 *                   additionalProperties:
 *                     type: number
 *       400:
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 */
router.post("/:raceId/settle", authMiddleware, predictionController.settleRace);

/**
 * @swagger
 * /race-results/{raceId}/breakdown:
 *   get:
 *     summary: Detailed breakdown of all team members' bets for a race/stage
 *     tags: [RaceResults]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: raceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: team_id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: stage
 *         schema:
 *           type: string
 *           default: race
 *     responses:
 *       200:
 *         description: Standings (ranked users) with per-bet hit/miss details
 */
router.get("/:raceId/breakdown", authMiddleware, predictionController.getRaceBreakdown);

export default router;
