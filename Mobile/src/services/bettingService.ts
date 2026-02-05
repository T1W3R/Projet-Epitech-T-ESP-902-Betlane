import { supabase } from "./supabaseClient";

export type BettingMarket = {
  id: string;
  race_id: string;
  type: "winner" | "podium" | "top10";
  status: "open" | "suspended" | "settled";
  created_at: string;
};

export type BettingSelection = {
  id: string;
  market_id: string;
  driver_id: string;
  name: string;
  odds_decimal: number;
  status: "open" | "void" | "won" | "lost";
};

export type BettingBet = {
  id: string;
  user_id: string;
  market_id: string;
  selection_id: string;
  cadillac: number;
  potential_return: number;
  status: "pending" | "won" | "lost" | "void" | "refunded";
  placed_at: string;
  settled_at: string | null;
};

export async function listMarkets(raceId: string): Promise<BettingMarket[]> {
  const { data, error } = await supabase
    .from("betting_markets")
    .select("*")
    .eq("race_id", raceId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data || []) as BettingMarket[];
}

export async function listSelections(
  marketId: string
): Promise<BettingSelection[]> {
  const { data, error } = await supabase
    .from("betting_selections")
    .select("*")
    .eq("market_id", marketId)
    .order("name", { ascending: true });
  if (error) throw error;
  return (data || []) as BettingSelection[];
}

export async function listUserBets(): Promise<BettingBet[]> {
  const { data, error } = await supabase
    .from("betting_bets")
    .select("*")
    .order("placed_at", { ascending: false });
  if (error) throw error;
  return (data || []) as BettingBet[];
}

export async function placeBet(
  marketId: string,
  selectionId: string,
  cadillac: number
): Promise<BettingBet> {
  const { data, error } = await supabase.rpc("place_bet", {
    p_market: marketId,
    p_selection: selectionId,
    p_cadillac: cadillac,
  });
  if (error) throw error;
  return data as BettingBet;
}
