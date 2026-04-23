import { Request, Response } from "express";
import * as betlaneResultsService from "../services/results.service";

export async function getBetlaneResultsLeaderboard(req: Request, res: Response) {
  const userId = (req as any).userId;
  const teamId = req.query.team_id as string | undefined;
  const raceId = req.query.race_id as string | undefined;
  const stage = (req.query.stage as string | undefined) || "race";

  if (!teamId || !raceId) {
    return res.status(400).json({ error: "team_id and race_id required" });
  }

  try {
    const result = await betlaneResultsService.getBetlaneResultsLeaderboard(userId, {
      team_id: teamId,
      race_id: raceId,
      stage,
    });

    return res.json(result);
  } catch (err: any) {
    if (err.message === "not a member of this team") {
      return res.status(403).json({ error: err.message });
    }

    return res.status(400).json({ error: err.message });
  }
}

export async function getSeasonLeaderboard(req: Request, res: Response) {
  const userId = (req as any).userId;
  const teamId = req.query.team_id as string | undefined;
  const season = req.query.season as string | undefined;

  if (!teamId) {
    return res.status(400).json({ error: "team_id required" });
  }

  try {
    const result = await betlaneResultsService.getSeasonLeaderboard(userId, {
      team_id: teamId,
      season,
    });

    return res.json(result);
  } catch (err: any) {
    if (err.message === "not a member of this team") {
      return res.status(403).json({ error: err.message });
    }

    return res.status(400).json({ error: err.message });
  }
}

export async function getBetlaneResultsDetails(req: Request, res: Response) {
  const userId = (req as any).userId;
  const teamId = req.query.team_id as string | undefined;
  const raceId = req.query.race_id as string | undefined;
  const stage = (req.query.stage as string | undefined) || "race";

  if (!teamId || !raceId) {
    return res.status(400).json({ error: "team_id and race_id required" });
  }

  try {
    const result = await betlaneResultsService.getBetlaneResultsDetails(userId, {
      team_id: teamId,
      race_id: raceId,
      stage,
    });

    return res.json(result);
  } catch (err: any) {
    if (err.message === "not a member of this team") {
      return res.status(403).json({ error: err.message });
    }

    return res.status(400).json({ error: err.message });
  }
}
