import { Request, Response } from "express";
import * as playerStatsService from "../services/player-stats.service";

export async function getPlayerStats(req: Request, res: Response) {
  const userId = (req as any).userId;
  const teamId = req.query.team_id as string | undefined;
  const season = req.query.season as string | undefined;

  if (!teamId) {
    return res.status(400).json({ error: "team_id required" });
  }

  try {
    const result = await playerStatsService.getPlayerStats(userId, {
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
