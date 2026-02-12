import { db } from "./dbClient";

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
  const { data, error } = await db.query<BettingMarket[]>(
    `/data/betting_markets?race_id=eq.${raceId}&order=created_at.asc`
  );
  if (error) throw new Error(error);
  return data || [];
}

export async function listSelections(marketId: string): Promise<BettingSelection[]> {
  const { data, error } = await db.query<BettingSelection[]>(
    `/data/betting_selections?market_id=eq.${marketId}&order=name.asc`
  );
  if (error) throw new Error(error);
  return data || [];
}

export async function listUserBets(): Promise<BettingBet[]> {
  const { data, error } = await db.query<BettingBet[]>(
    `/data/betting_bets?order=placed_at.desc`
  );
  if (error) throw new Error(error);
  return data || [];
}

export async function placeBet(
  marketId: string,
  selectionId: string,
  cadillac: number
): Promise<BettingBet> {
  const { data, error } = await db.rpc<BettingBet>("place_bet", {
    p_market: marketId,
    p_selection: selectionId,
    p_cadillac: cadillac,
  });
  if (error) throw new Error(error);
  return data as BettingBet;
}
