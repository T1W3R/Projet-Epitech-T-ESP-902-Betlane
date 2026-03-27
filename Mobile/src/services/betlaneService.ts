import { db } from "./dbClient";
import type { RaceStage } from "../data/mockData";

export type BetlaneBetType =
  | "winner_exact"
  | "podium_exact_order"
  | "podium_any_order"
  | "top3_driver"
  | "top5_driver"
  | "top10_driver"
  | "fastest_lap"
  | "team_winner"
  | "number_of_dnfs_exact"
  | "number_of_dnfs_range"
  | "safety_car_yes_no"
  | "virtual_safety_car"
  | "first_dnf"
  | "first_crash"
  | "last_driver"
  | "driver_penalty"
  | "most_positions_gained";

export type BetlaneSlipPayload = {
  bet_type: BetlaneBetType;
  prediction: unknown;
  joker?: boolean;
  all_in?: boolean;
  safe_bet?: boolean;
};

export type BetlaneBetRow = {
  id: string;
  user_id: string;
  team_id: string;
  race_id: string;
  stage: RaceStage;
  bet_type: BetlaneBetType;
  prediction: unknown;
  joker: boolean;
  all_in: boolean;
  safe_bet: boolean;
  status: "pending" | "settled";
  base_points_awarded?: number | null;
  final_points_awarded?: number | null;
  pick_rate_snapshot?: number | null;
  settled_at?: string | null;
  created_at: string;
  updated_at: string;
};

export async function saveBetlaneSlip(
  teamId: string,
  raceId: string,
  stage: RaceStage,
  bets: BetlaneSlipPayload[],
): Promise<{ ok: boolean; bets: BetlaneBetRow[] }> {
  const { data, error } = await db.query<{ ok: boolean; bets: BetlaneBetRow[] }>(
    "/api/betlane-bets",
    {
      method: "POST",
      body: JSON.stringify({
        team_id: teamId,
        race_id: raceId,
        stage,
        bets: bets.map((b) => ({
          bet_type: b.bet_type,
          prediction: b.prediction,
          joker: !!b.joker,
          all_in: !!b.all_in,
          safe_bet: !!b.safe_bet,
        })),
      }),
    },
  );
  if (error) throw new Error(error);
  return data as { ok: boolean; bets: BetlaneBetRow[] };
}

export async function fetchBetlaneBets(
  teamId: string,
  raceId: string,
  stage: RaceStage,
): Promise<BetlaneBetRow[]> {
  const { data, error } = await db.query<BetlaneBetRow[]>(
    `/data/betlane_bets?team_id=eq.${encodeURIComponent(teamId)}&race_id=eq.${encodeURIComponent(raceId)}&stage=eq.${stage}&order=created_at.asc`,
  );
  if (error) throw new Error(error);
  return (data || []) as BetlaneBetRow[];
}
