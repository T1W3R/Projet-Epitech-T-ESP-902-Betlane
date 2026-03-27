import { Request, Response } from "express";
import * as predictionService from "../services/prediction.service";
import { Stage, PredictionType } from "../types";

const VALID_STAGES: Stage[] = ["sprint_qualifying", "sprint", "qualifying", "race"];
const VALID_TYPES: PredictionType[] = ["winner", "podium", "top10"];

export async function saveUserPrediction(req: Request, res: Response) {
  const userId = (req as any).userId;
  const { team_id, race_id, stage = "race", type, selections, odds } = req.body;

  if (!team_id || !race_id || !type || !Array.isArray(selections)) {
    return res.status(400).json({ error: "team_id, race_id, type, selections (array) required" });
  }
  if (!VALID_STAGES.includes(stage)) {
    return res.status(400).json({ error: "stage must be sprint_qualifying, sprint, qualifying or race" });
  }
  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({ error: "type must be winner, podium or top10" });
  }

  try {
    const result = await predictionService.saveUserPrediction(userId, { team_id, race_id, stage, type, selections, odds });
    res.json(result);
  } catch (err: any) {
    console.error("save_prediction error:", err.message);
    res.status(400).json({ error: err.message });
  }
}

export async function saveTeamPrediction(req: Request, res: Response) {
  const userId = (req as any).userId;
  const { team_id, race_id, stage = "race", type, selections } = req.body;

  if (!team_id || !race_id || !type || !Array.isArray(selections)) {
    return res.status(400).json({ error: "team_id, race_id, type, selections (array) required" });
  }
  if (!VALID_STAGES.includes(stage)) {
    return res.status(400).json({ error: "stage must be sprint_qualifying, sprint, qualifying or race" });
  }
  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({ error: "type must be winner, podium or top10" });
  }

  try {
    const result = await predictionService.saveTeamPrediction(userId, { team_id, race_id, stage, type, selections });
    res.json(result);
  } catch (err: any) {
    console.error("save_team_prediction error:", err.message);
    res.status(400).json({ error: err.message });
  }
}

export async function saveTeamRanking(req: Request, res: Response) {
  const userId = (req as any).userId;
  const { team_id, bet_key, items } = req.body;

  if (!team_id || !bet_key || !Array.isArray(items)) {
    return res.status(400).json({ error: "team_id, bet_key, items (array) required" });
  }

  try {
    const result = await predictionService.saveTeamRanking(userId, { team_id, bet_key, items });
    res.json(result);
  } catch (err: any) {
    console.error("save_team_ranking error:", err.message);
    res.status(400).json({ error: err.message });
  }
}

export async function postRaceResult(req: Request, res: Response) {
  const { race_id, stage = "race", winner_id, top10_ids } = req.body;

  if (!race_id || !top10_ids || !Array.isArray(top10_ids)) {
    return res.status(400).json({ error: "race_id and top10_ids (array) required" });
  }
  if (!VALID_STAGES.includes(stage)) {
    return res.status(400).json({ error: "stage must be sprint_qualifying, sprint, qualifying or race" });
  }

  try {
    await predictionService.saveRaceResult({ race_id, stage, winner_id, top10_ids });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function settleRace(req: Request, res: Response) {
  const raceId = req.params.raceId;
  const stage = (req.query.stage as string) || "race";

  try {
    await predictionService.settleRacePredictions(raceId, stage);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}
