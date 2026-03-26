import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as predictionController from "../controllers/prediction.controller";

const router = Router();

/**
 * @swagger
 * /race-results:
 *   post:
 *     summary: Record actual results for a race stage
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
 *               winner_id:
 *                 type: string
 *               top10_ids:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Results recorded
 *       400:
 *         description: Validation error
 */
router.post("/", authMiddleware, predictionController.postRaceResult);

/**
 * @swagger
 * /race-results/{raceId}/settle:
 *   post:
 *     summary: Compare predictions against actual results and settle scores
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
 *     responses:
 *       200:
 *         description: Settlement complete
 *       400:
 *         description: Error during settlement
 */
router.post("/:raceId/settle", authMiddleware, predictionController.settleRace);

export default router;
