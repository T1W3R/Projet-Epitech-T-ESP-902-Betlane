import { Stage, PredictionType } from "../types";

export interface UserPredictionDto {
  team_id: string;
  race_id: string;
  stage?: Stage;
  type: PredictionType;
  selections: string[];
  odds?: unknown;
}

export interface TeamPredictionDto {
  team_id: string;
  race_id: string;
  stage?: Stage;
  type: PredictionType;
  selections: string[];
}

export interface TeamRankingDto {
  team_id: string;
  bet_key: string;
  items: string[];
}

export interface RaceResultDto {
  race_id: string;
  stage?: Stage;
  winner_id?: string;
  top10_ids: string[];
  /** Champs Betlane (fastest_lap_driver_id, full_classification, etc.) */
  extras?: Record<string, unknown>;
}

export interface DataQueryDto {
  select?: string;
  order?: string;
  limit?: string;
  single?: string;
  [key: string]: string | undefined;
}

export interface DataMutationDto {
  data: Record<string, unknown>;
}

export interface DataPatchDto {
  data: Record<string, unknown>;
  filters: Array<{ column: string; operator: string; value: unknown }>;
}

export interface DataDeleteDto {
  filters: Array<{ column: string; operator: string; value: unknown }>;
}
