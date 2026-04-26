import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as rpcController from "../controllers/rpc.controller";

const router = Router();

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
 *         description: |
 *           Name of the stored procedure. Predictions:
 *           - save_prediction (user prediction: winner, podium, top10)
 *           - save_team_prediction (group prediction: winner, top10)
 *           - save_team_ranking (ranking saved by bet_key)
 *           Others: create_team, place_bet, settle_market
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
router.post("/:functionName", authMiddleware, rpcController.callRpc);

export default router;
