ALTER TABLE public.race_results
  ADD COLUMN IF NOT EXISTS extras JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.betlane_bets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  race_id TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'race' CHECK (stage IN ('sprint_qualifying','sprint','qualifying','race')),
  bet_type TEXT NOT NULL CHECK (bet_type IN (
    'winner_exact',
    'podium_exact_order',
    'podium_any_order',
    'top3_driver',
    'top5_driver',
    'top10_driver',
    'fastest_lap',
    'team_winner',
    'number_of_dnfs_exact',
    'number_of_dnfs_range',
    'safety_car_yes_no',
    'virtual_safety_car',
    'first_dnf',
    'first_crash',
    'last_driver',
    'driver_penalty',
    'most_positions_gained'
  )),
  prediction JSONB NOT NULL,
  joker BOOLEAN NOT NULL DEFAULT false,
  all_in BOOLEAN NOT NULL DEFAULT false,
  safe_bet BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','settled')),
  base_points_awarded INTEGER,
  final_points_awarded INTEGER,
  pick_rate_snapshot NUMERIC(8,6),
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT betlane_bets_modifier_exclusive CHECK (
    (CASE WHEN joker THEN 1 ELSE 0 END)
    + (CASE WHEN all_in THEN 1 ELSE 0 END)
    + (CASE WHEN safe_bet THEN 1 ELSE 0 END) <= 1
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_betlane_joker_one_per_race
  ON public.betlane_bets (user_id, race_id, stage)
  WHERE joker = true;

CREATE INDEX IF NOT EXISTS idx_betlane_race_stage_pending
  ON public.betlane_bets (race_id, stage)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_betlane_user_team_race_stage
  ON public.betlane_bets (user_id, team_id, race_id, stage);
