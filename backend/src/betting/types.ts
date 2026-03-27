export const BET_TYPES = [
  "winner_exact",
  "podium_exact_order",
  "podium_any_order",
  "top3_driver",
  "top5_driver",
  "top10_driver",
  "fastest_lap",
  "team_winner",
  "number_of_dnfs_exact",
  "number_of_dnfs_range",
  "safety_car_yes_no",
  "virtual_safety_car",
  "first_dnf",
  "first_crash",
  "last_driver",
  "driver_penalty",
  "most_positions_gained",
] as const;

export type BetType = (typeof BET_TYPES)[number];

export type RaceExtras = {
  fastest_lap_driver_id?: string | null;
  constructors_winner_id?: string | null;
  safety_car?: boolean | null;
  virtual_safety_car?: boolean | null;
  dnf_count?: number | null;
  dnf_ordered_driver_ids?: string[] | null;
  first_crash_driver_id?: string | null;
  last_classified_driver_id?: string | null;
  penalty_driver_id?: string | null;
  most_positions_gained_driver_id?: string | null;
  full_classification?: string[] | null;
};

export type RaceResultContext = {
  winner_id: string | null;
  top10_ids: unknown;
  extras: RaceExtras;
};

export type BetlaneBetInput = {
  bet_type: BetType;
  prediction: unknown;
  joker: boolean;
  all_in: boolean;
  safe_bet: boolean;
};

export const BASE_POINTS: Record<BetType, number> = {
  winner_exact: 30,
  podium_exact_order: 50,
  podium_any_order: 20,
  top3_driver: 10,
  top5_driver: 6,
  top10_driver: 3,
  fastest_lap: 8,
  team_winner: 6,
  number_of_dnfs_exact: 12,
  number_of_dnfs_range: 6,
  safety_car_yes_no: 5,
  virtual_safety_car: 4,
  first_dnf: 6,
  first_crash: 6,
  last_driver: 4,
  driver_penalty: 5,
  most_positions_gained: 7,
};
