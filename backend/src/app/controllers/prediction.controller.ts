import { Request, Response } from "express";
import * as predictionService from "../services/prediction.service";
import * as betlaneService from "../services/betlane.service";
import { Stage, PredictionType } from "../types";
import { pool } from "../models/db";

const VALID_STAGES: Stage[] = ["sprint_qualifying", "sprint", "qualifying", "race"];
const VALID_TYPES: PredictionType[] = ["winner", "podium", "top10"];

/**
 * Normalise un identifiant de pilote pour qu'il puisse être comparé entre
 * sources hétérogènes. L'émulateur et certains résultats utilisent des codes
 * F1 à 3 lettres (ex: "lec", "ver"), tandis que l'API f1api-like renvoie des
 * slugs longs comme "leclerc" ou "max_verstappen". On prend donc les 3
 * premières lettres du dernier "mot" (split sur _ / - / espace) :
 *   "lec"            -> "lec"
 *   "leclerc"        -> "lec"
 *   "max_verstappen" -> "ver"
 *   "antonelli"      -> "ant"
 */
function normalizeDriverId(id: string | null | undefined): string {
  if (!id) return "";
  const s = String(id).toLowerCase().trim();
  if (!s) return "";
  if (s.length <= 3) return s;
  const parts = s.split(/[_\s-]+/).filter(Boolean);
  const last = parts[parts.length - 1] || s;
  return last.slice(0, 3);
}

/**
 * Calcule les points des prédictions classiques (user_predictions) pour la
 * course/étape donnée, en appliquant le même barème que
 * public.settle_team_predictions (25/18/15/12/10/8/6/4/2/1).
 * Retourne une Map<team_id, { userId, points }[]>.
 */
async function computeLegacyUserPredictionPoints(
  raceId: string,
  stage: string
): Promise<Map<string, { userId: string; points: number }[]>> {
  const posPoints = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  const byTeam = new Map<string, { userId: string; points: number }[]>();

  const rrRes = await pool.query(
    `SELECT winner_id, top10_ids FROM public.race_results WHERE race_id = $1 AND stage = $2`,
    [raceId, stage]
  );
  if (rrRes.rows.length === 0) return byTeam;
  const winnerN = normalizeDriverId(rrRes.rows[0].winner_id);
  const top10Raw: string[] = Array.isArray(rrRes.rows[0].top10_ids)
    ? rrRes.rows[0].top10_ids
    : [];
  const top10N = top10Raw.map((d) => normalizeDriverId(d));

  const preds = await pool.query(
    `SELECT user_id, team_id, type, selections
     FROM public.user_predictions
     WHERE race_id = $1 AND stage = $2`,
    [raceId, stage]
  );

  const pointsByMember = new Map<string, number>();
  for (const p of preds.rows) {
    const sel: string[] = Array.isArray(p.selections) ? p.selections : [];
    const selN = sel.map((d) => normalizeDriverId(d));
    let points = 0;
    if (p.type === "winner") {
      if (selN[0] && winnerN && selN[0] === winnerN) points = 25;
    } else if (p.type === "podium") {
      for (let i = 0; i < Math.min(selN.length, 3); i++) {
        if (selN[i] && top10N[i] && selN[i] === top10N[i]) points += posPoints[i];
      }
    } else if (p.type === "top10") {
      const max = Math.min(selN.length, top10N.length, 10);
      for (let i = 0; i < max; i++) {
        if (selN[i] && top10N[i] && selN[i] === top10N[i]) points += posPoints[i];
      }
    }
    const key = `${p.team_id}\t${p.user_id}`;
    pointsByMember.set(key, (pointsByMember.get(key) ?? 0) + points);
  }

  for (const [key, pts] of pointsByMember) {
    const [teamId, userId] = key.split("\t");
    if (!byTeam.has(teamId)) byTeam.set(teamId, []);
    byTeam.get(teamId)!.push({ userId, points: pts });
  }
  return byTeam;
}

/**
 * Fusionne deux maps team -> [{userId, points}] en additionnant les points
 * quand un même user apparaît dans plusieurs sources.
 */
function mergePointsByTeam(
  ...maps: Map<string, { userId: string; points: number }[]>[]
): Map<string, { userId: string; points: number }[]> {
  const merged = new Map<string, { userId: string; points: number }[]>();
  for (const m of maps) {
    for (const [teamId, arr] of m) {
      if (!merged.has(teamId)) merged.set(teamId, []);
      merged.get(teamId)!.push(...arr);
    }
  }
  return merged;
}

/**
 * Publie un message de podium (top 3 parieurs) dans chaque groupe impliqué,
 * sous forme d'un JSON structuré pour que le chat mobile puisse l'afficher
 * sous forme de podium graphique plutôt qu'en texte brut.
 */
async function publishPodiumMessages(
  pointsByTeam: Map<string, { userId: string; points: number }[]>,
  raceId: string,
  stage: string
) {
  const raceResultRes = await pool.query(
    `SELECT updated_at FROM public.race_results WHERE race_id = $1 AND stage = $2 LIMIT 1`,
    [raceId, stage]
  );
  const resultUpdatedAtRaw = raceResultRes.rows[0]?.updated_at;
  const resultUpdatedAt = resultUpdatedAtRaw
    ? new Date(resultUpdatedAtRaw).toISOString()
    : "unknown";

  for (const [teamId, usersPoints] of pointsByTeam) {
    if (!usersPoints || usersPoints.length === 0) continue;

    const pointsMap = new Map<string, number>();
    for (const { userId, points } of usersPoints) {
      pointsMap.set(userId, (pointsMap.get(userId) || 0) + points);
    }

    const sortedUsers = Array.from(pointsMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    if (sortedUsers.length === 0) continue;

    const userIds = sortedUsers.map((u) => u[0]);
    const profilesRes = await pool.query(
      `SELECT id, display_name, email, avatar_url FROM public.profiles WHERE id = ANY($1)`,
      [userIds]
    );
    const profileMap = new Map<string, { name: string; avatar_url: string | null }>();
    for (const p of profilesRes.rows) {
      profileMap.set(p.id, {
        name: p.display_name || (p.email ? String(p.email).split("@")[0] : "Inconnu"),
        avatar_url: p.avatar_url || null,
      });
    }

    const totalsRes = await pool.query(
      `SELECT user_id, points
       FROM public.team_members
       WHERE team_id = $1 AND user_id = ANY($2)`,
      [teamId, userIds]
    );
    const totalByUser = new Map<string, number>();
    for (const row of totalsRes.rows) {
      totalByUser.set(row.user_id, Number(row.points) || 0);
    }

    const results = sortedUsers.map(([userId, racePoints], i) => {
      const prof = profileMap.get(userId);
      const totalPoints = totalByUser.get(userId) ?? racePoints;
      return {
        userId,
        name: prof?.name || "Inconnu",
        avatar_url: prof?.avatar_url || null,
        points: totalPoints,
        race_points: racePoints,
        rank: i + 1,
      };
    });

    const content = JSON.stringify({
      type: "podium",
      raceId,
      stage,
      resultUpdatedAt,
      teamId,
      results,
    });

    const teamOwnerRes = await pool.query(
      `SELECT owner_id FROM public.teams WHERE id = $1`,
      [teamId]
    );
    if (teamOwnerRes.rows.length === 0) continue;

    const ownerId = teamOwnerRes.rows[0].owner_id;

    // Idempotence : même course / étape / version des résultats, sans utiliser SQL LIKE
    // (dans LIKE, _ et % sont des métacaractères, ce qui faisait rater l’existant
    // quand l’id de course contient un underscore et déclenchait N inserts similaires
    // au nombre de règlements / membres vus côté front).
    const markerType = '"type":"podium"';
    const markerRace = `"raceId":${JSON.stringify(raceId)}`;
    const markerStage = `"stage":${JSON.stringify(stage)}`;
    const markerUpdated = `"resultUpdatedAt":${JSON.stringify(resultUpdatedAt)}`;

    await pool.query(
      `INSERT INTO public.team_messages (team_id, user_id, content, created_at)
       SELECT $1, $2, $3, now()
       WHERE NOT EXISTS (
         SELECT 1 FROM public.team_messages tm
         WHERE tm.team_id = $1
           AND position($4 in tm.content) > 0
           AND position($5 in tm.content) > 0
           AND position($6 in tm.content) > 0
           AND position($7 in tm.content) > 0
       )`,
      [teamId, ownerId, content, markerType, markerRace, markerStage, markerUpdated]
    );
  }
}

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
  const { race_id, stage = "race", winner_id, top10_ids, extras } = req.body;

  if (!race_id || !top10_ids || !Array.isArray(top10_ids)) {
    return res.status(400).json({ error: "race_id and top10_ids (array) required" });
  }
  if (!VALID_STAGES.includes(stage)) {
    return res.status(400).json({ error: "stage must be sprint_qualifying, sprint, qualifying or race" });
  }

  try {
    await predictionService.saveRaceResult({
      race_id,
      stage,
      winner_id,
      top10_ids,
      extras: extras && typeof extras === "object" ? extras : undefined,
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function settleRace(req: Request, res: Response) {
  const rid = req.params.raceId;
  const raceId = Array.isArray(rid) ? rid[0] : rid;
  const stage = (req.query.stage as string) || "race";
  const dynamicScoring =
    req.query.dynamic_scoring === "1" || req.query.dynamic_scoring === "true";
  const includeLegacy =
    req.query.include_legacy_team !== "0" && req.query.include_legacy_team !== "false";

  try {
    const out = await predictionService.settleRaceWithBetlane(raceId, stage, {
      dynamicScoring,
      includeLegacyTeam: includeLegacy,
    });

    // Ajoute les points des prédictions classiques (user_predictions) au
    // calcul du podium, pour que les utilisateurs qui ne parient que sur
    // winner / podium / top10 apparaissent aussi au classement.
    const legacyPoints = await computeLegacyUserPredictionPoints(raceId, stage);

    // Mise à jour des points team_members pour les prédictions legacy qui ont scoré.
    // settle_team_predictions (SQL) compare sans normalisation donc rate les IDs longs
    // (ex: "max_verstappen" vs "ver"). On corrige ici avec les points déjà calculés.
    for (const [teamId, usersPoints] of legacyPoints) {
      for (const { userId, points } of usersPoints) {
        if (points > 0) {
          await pool.query(
            `UPDATE public.team_members SET points = points + $1 WHERE team_id = $2 AND user_id = $3`,
            [points, teamId, userId]
          );
        }
      }
    }

    const combined = mergePointsByTeam(out.points_by_team, legacyPoints);

    await publishPodiumMessages(combined, raceId, stage);

    res.json({
      ok: true,
      betlane_settled: out.settled,
      points_by_user: out.points_by_user,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

/**
 * Retourne le détail complet de ce qu'ont parié tous les membres d'une équipe
 * sur une course/étape donnée, avec pour chaque sélection si elle correspond
 * au résultat officiel (hit / miss) et combien de points elle a rapporté.
 * Utilisé par le chat mobile quand on clique sur le message de podium pour
 * afficher un classement détaillé et le récap des paris de chaque membre.
 */
export async function getRaceBreakdown(req: Request, res: Response) {
  const rid = req.params.raceId;
  const raceId = Array.isArray(rid) ? rid[0] : rid;
  const stage = (req.query.stage as string) || "race";
  const teamId = req.query.team_id as string;

  if (!teamId) {
    return res.status(400).json({ error: "team_id required" });
  }
  if (!VALID_STAGES.includes(stage as Stage)) {
    return res.status(400).json({ error: "invalid stage" });
  }

  try {
    const posPoints = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

    const rrRes = await pool.query(
      `SELECT winner_id, top10_ids FROM public.race_results WHERE race_id = $1 AND stage = $2`,
      [raceId, stage]
    );
    const winnerIdRaw: string | null = rrRes.rows[0]?.winner_id ?? null;
    const top10Raw: string[] = Array.isArray(rrRes.rows[0]?.top10_ids)
      ? rrRes.rows[0].top10_ids
      : [];
    const winnerN = normalizeDriverId(winnerIdRaw);
    const top10N = top10Raw.map((d) => normalizeDriverId(d));

    const members = await pool.query(
      `SELECT tm.user_id, p.display_name, p.email, p.avatar_url
       FROM public.team_members tm
       LEFT JOIN public.profiles p ON p.id = tm.user_id
       WHERE tm.team_id = $1`,
      [teamId]
    );

    const preds = await pool.query(
      `SELECT user_id, type, selections
       FROM public.user_predictions
       WHERE race_id = $1 AND stage = $2 AND team_id = $3`,
      [raceId, stage, teamId]
    );

    const bets = await pool.query(
      `SELECT user_id, bet_type, prediction, status, final_points_awarded, base_points_awarded
       FROM public.betlane_bets
       WHERE race_id = $1 AND stage = $2 AND team_id = $3`,
      [raceId, stage, teamId]
    );

    type BetDetail = {
      kind: "legacy" | "betlane";
      type: string;
      selections: string[];
      hits: { position: number; predicted: string; actual: string | null; correct: boolean; points: number }[];
      points: number;
      status?: string;
    };

    const perUser = new Map<
      string,
      {
        userId: string;
        name: string;
        avatar_url: string | null;
        totalPoints: number;
        bets: BetDetail[];
      }
    >();

    const ensureUser = (userId: string) => {
      if (!perUser.has(userId)) {
        const m = members.rows.find((r: any) => r.user_id === userId);
        perUser.set(userId, {
          userId,
          name:
            m?.display_name ||
            (m?.email ? String(m.email).split("@")[0] : "Inconnu"),
          avatar_url: m?.avatar_url || null,
          totalPoints: 0,
          bets: [],
        });
      }
      return perUser.get(userId)!;
    };

    for (const m of members.rows) ensureUser(m.user_id);

    for (const p of preds.rows) {
      const sel: string[] = Array.isArray(p.selections) ? p.selections : [];
      const selN = sel.map((d) => normalizeDriverId(d));
      const detail: BetDetail = {
        kind: "legacy",
        type: p.type,
        selections: sel,
        hits: [],
        points: 0,
      };

      if (p.type === "winner") {
        const correct = !!selN[0] && !!winnerN && selN[0] === winnerN;
        const pts = correct ? 25 : 0;
        detail.hits.push({
          position: 1,
          predicted: sel[0] ?? "",
          actual: winnerIdRaw,
          correct,
          points: pts,
        });
        detail.points = pts;
      } else if (p.type === "podium") {
        for (let i = 0; i < Math.min(sel.length, 3); i++) {
          const correct = !!selN[i] && !!top10N[i] && selN[i] === top10N[i];
          const pts = correct ? posPoints[i] : 0;
          detail.hits.push({
            position: i + 1,
            predicted: sel[i] ?? "",
            actual: top10Raw[i] ?? null,
            correct,
            points: pts,
          });
          detail.points += pts;
        }
      } else if (p.type === "top10") {
        const max = Math.min(sel.length, 10);
        for (let i = 0; i < max; i++) {
          const correct =
            !!selN[i] && !!top10N[i] && selN[i] === top10N[i];
          const pts = correct ? posPoints[i] : 0;
          detail.hits.push({
            position: i + 1,
            predicted: sel[i] ?? "",
            actual: top10Raw[i] ?? null,
            correct,
            points: pts,
          });
          detail.points += pts;
        }
      }

      const u = ensureUser(p.user_id);
      u.bets.push(detail);
      u.totalPoints += detail.points;
    }

    for (const b of bets.rows) {
      const pred = b.prediction || {};
      const sel: string[] = Array.isArray(pred.selections)
        ? pred.selections
        : Array.isArray(pred)
        ? pred
        : [];
      const pts =
        typeof b.final_points_awarded === "number"
          ? b.final_points_awarded
          : typeof b.base_points_awarded === "number"
          ? b.base_points_awarded
          : 0;
      const detail: BetDetail = {
        kind: "betlane",
        type: b.bet_type,
        selections: sel,
        hits: [],
        points: pts,
        status: b.status,
      };
      const u = ensureUser(b.user_id);
      u.bets.push(detail);
      u.totalPoints += pts;
    }

    const standings = Array.from(perUser.values())
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .map((u, i) => ({ ...u, rank: i + 1 }));

    res.json({
      ok: true,
      race_id: raceId,
      stage,
      team_id: teamId,
      result: {
        winner_id: winnerIdRaw,
        top10_ids: top10Raw,
      },
      standings,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function saveBetlaneBets(req: Request, res: Response) {
  const userId = (req as any).userId;
  try {
    const result = await betlaneService.replaceBetlaneSlip(userId, req.body);
    res.json(result);
  } catch (err: any) {
    if (err.message === "not a member of this team") {
      return res.status(403).json({ error: err.message });
    }
    res.status(400).json({ error: err.message });
  }
}
