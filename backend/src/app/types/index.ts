import { Request } from "express";

export interface AuthenticatedRequest extends Request {
  userId: string;
}

export type Stage = "sprint_qualifying" | "sprint" | "qualifying" | "race";
export type PredictionType = "winner" | "podium" | "top10";

export interface QueryFilter {
  column: string;
  operator: "eq";
  value: unknown;
}
