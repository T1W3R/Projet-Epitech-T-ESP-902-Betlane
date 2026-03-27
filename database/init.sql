-- ============================================
-- F1 Mates Database Initialization Script
-- F1 Mates Database - Local PostgreSQL
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- AUTH: User authentication
-- ============================================

-- Auth schema
CREATE SCHEMA IF NOT EXISTS auth;

-- Stub users table
CREATE TABLE IF NOT EXISTS auth.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE,
  encrypted_password TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Configuration variable for current user (simulates auth.uid())
-- Set this before queries: SET app.current_user_id = 'your-uuid';
CREATE OR REPLACE FUNCTION auth.uid() 
RETURNS UUID 
LANGUAGE plpgsql 
STABLE
AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_user_id', true), '')::UUID;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

-- Insert a default test user
INSERT INTO auth.users (id, email, encrypted_password)
VALUES ('00000000-0000-0000-0000-000000000001', 'testuser@f1mates.local', crypt('password123', gen_salt('bf')))
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- PROFILES TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT,
  avatar_url TEXT,
  favorite_team TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Auto-create profile for new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Create profile for existing test user
INSERT INTO public.profiles (id, email, display_name)
VALUES ('00000000-0000-0000-0000-000000000001', 'testuser@f1mates.local', 'Test User')
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- TEAMS TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  logo_id TEXT,
  is_open BOOLEAN NOT NULL DEFAULT true,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.team_members (
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  points INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY(team_id, user_id)
);

-- Add points column if table already exists without it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'team_members' AND column_name = 'points'
  ) THEN
    ALTER TABLE public.team_members ADD COLUMN points INTEGER NOT NULL DEFAULT 0;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.team_rankings (
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  bet_key TEXT NOT NULL,
  items JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY(team_id, bet_key)
);

-- Save team ranking (paris du groupe)
CREATE OR REPLACE FUNCTION public.save_team_ranking(
  p_team_id UUID,
  p_bet_key TEXT,
  p_items JSONB
)
RETURNS public.team_rankings
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_row public.team_rankings;
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.team_members WHERE team_id = p_team_id AND user_id = v_user_id) THEN
    RAISE EXCEPTION 'not a member of this team';
  END IF;

  IF jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'items must be array';
  END IF;

  INSERT INTO public.team_rankings(team_id, bet_key, items, updated_at)
  VALUES (p_team_id, p_bet_key, p_items, now())
  ON CONFLICT (team_id, bet_key)
  DO UPDATE SET items = EXCLUDED.items, updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END $$;

CREATE TABLE IF NOT EXISTS public.team_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_messages_team_time ON public.team_messages(team_id, created_at DESC);

-- Create team function
CREATE OR REPLACE FUNCTION public.create_team(
  p_name TEXT,
  p_description TEXT DEFAULT NULL,
  p_logo_id TEXT DEFAULT NULL,
  p_is_open BOOLEAN DEFAULT true
) RETURNS public.teams
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams;
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  
  INSERT INTO public.teams(name, description, logo_id, is_open, owner_id)
  VALUES (p_name, p_description, p_logo_id, COALESCE(p_is_open, true), v_user_id)
  RETURNING * INTO v_team;

  INSERT INTO public.team_members(team_id, user_id, role)
  VALUES (v_team.id, v_user_id, 'owner')
  ON CONFLICT DO NOTHING;

  RETURN v_team;
END;
$$;

-- ============================================
-- BETTING TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS public.betting_markets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('winner','podium','top10')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','suspended','settled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.betting_selections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  market_id UUID NOT NULL REFERENCES public.betting_markets(id) ON DELETE CASCADE,
  driver_id TEXT NOT NULL,
  name TEXT NOT NULL,
  odds_decimal NUMERIC(6,2) NOT NULL CHECK (odds_decimal >= 1.01),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','void','won','lost'))
);

CREATE TABLE IF NOT EXISTS public.betting_bets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  market_id UUID NOT NULL REFERENCES public.betting_markets(id) ON DELETE CASCADE,
  selection_id UUID NOT NULL REFERENCES public.betting_selections(id) ON DELETE CASCADE,
  stake NUMERIC(10,2) NOT NULL CHECK (stake > 0),
  potential_return NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','won','lost','void','refunded')),
  placed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_markets_race_type ON public.betting_markets(race_id, type);
CREATE INDEX IF NOT EXISTS idx_selections_market ON public.betting_selections(market_id);
CREATE INDEX IF NOT EXISTS idx_bets_user ON public.betting_bets(user_id, placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_bets_market ON public.betting_bets(market_id);

-- Place bet function
CREATE OR REPLACE FUNCTION public.place_bet(p_market UUID, p_selection UUID, p_stake NUMERIC)
RETURNS public.betting_bets
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_odds NUMERIC(6,2);
  v_row public.betting_bets;
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN 
    RAISE EXCEPTION 'not authenticated'; 
  END IF;
  
  PERFORM 1 FROM public.betting_markets m WHERE m.id = p_market AND m.status = 'open';
  IF NOT FOUND THEN 
    RAISE EXCEPTION 'market closed'; 
  END IF;
  
  SELECT s.odds_decimal INTO v_odds 
  FROM public.betting_selections s 
  WHERE s.id = p_selection AND s.market_id = p_market AND s.status = 'open';
  
  IF v_odds IS NULL THEN 
    RAISE EXCEPTION 'invalid selection'; 
  END IF;
  
  INSERT INTO public.betting_bets(user_id, market_id, selection_id, stake, potential_return)
  VALUES (v_user_id, p_market, p_selection, p_stake, p_stake * v_odds)
  RETURNING * INTO v_row;
  
  RETURN v_row;
END $$;

-- Settle market function
CREATE OR REPLACE FUNCTION public.settle_market(p_market UUID, p_winner_selection_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.betting_selections s
  SET status = CASE WHEN s.id = ANY(p_winner_selection_ids) THEN 'won' ELSE 'lost' END
  WHERE s.market_id = p_market AND s.status IN ('open','void');

  UPDATE public.betting_bets b
  SET status = CASE WHEN b.selection_id = ANY(p_winner_selection_ids) THEN 'won' ELSE 'lost' END,
      settled_at = now()
  WHERE b.market_id = p_market AND b.status = 'pending';

  UPDATE public.betting_markets m
  SET status = 'settled'
  WHERE m.id = p_market;
END $$;

-- ============================================
-- TEAM PREDICTIONS (prédictions par groupe pour comparer aux résultats)
-- ============================================

CREATE TABLE IF NOT EXISTS public.team_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  race_id TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'race' CHECK (stage IN ('sprint_qualifying','sprint','qualifying','race')),
  type TEXT NOT NULL CHECK (type IN ('winner','podium','top10')),
  selections JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(team_id, race_id, stage)
);

CREATE INDEX IF NOT EXISTS idx_team_predictions_team_race ON public.team_predictions(team_id, race_id);

-- Save team prediction (groupe) - stage = étape (sprint_qualifying, sprint, qualifying, race)
CREATE OR REPLACE FUNCTION public.save_team_prediction(
  p_team_id UUID,
  p_race_id TEXT,
  p_stage TEXT,
  p_type TEXT,
  p_selections JSONB
)
RETURNS public.team_predictions
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_row public.team_predictions;
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.team_members WHERE team_id = p_team_id AND user_id = v_user_id) THEN
    RAISE EXCEPTION 'not a member of this team';
  END IF;

  IF p_stage NOT IN ('sprint_qualifying','sprint','qualifying','race') THEN
    RAISE EXCEPTION 'invalid stage';
  END IF;

  IF p_type NOT IN ('winner','podium','top10') THEN
    RAISE EXCEPTION 'invalid type (winner, podium or top10 only)';
  END IF;

  IF jsonb_typeof(p_selections) <> 'array' THEN
    RAISE EXCEPTION 'selections must be array';
  END IF;

  DELETE FROM public.team_predictions
  WHERE team_id = p_team_id AND race_id = p_race_id AND stage = p_stage;

  INSERT INTO public.team_predictions(team_id, race_id, stage, type, selections, updated_at)
  VALUES (p_team_id, p_race_id, p_stage, p_type, p_selections, now())
  ON CONFLICT (team_id, race_id, stage)
  DO UPDATE SET type = EXCLUDED.type, selections = EXCLUDED.selections, updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END $$;

-- ============================================
-- RACE RESULTS (résultats réels par étape)
-- ============================================

CREATE TABLE IF NOT EXISTS public.race_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_id TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'race' CHECK (stage IN ('sprint_qualifying','sprint','qualifying','race')),
  winner_id TEXT,
  top10_ids JSONB NOT NULL DEFAULT '[]',
  extras JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(race_id, stage)
);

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

-- ============================================
-- USER PREDICTIONS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.user_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  race_id TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'race' CHECK (stage IN ('sprint_qualifying','sprint','qualifying','race')),
  type TEXT NOT NULL CHECK (type IN ('winner','podium','top10')),
  selections JSONB NOT NULL,
  odds JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','settled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_predictions_unique
  ON public.user_predictions(user_id, team_id, race_id, stage);

-- Save prediction function (stage = étape : sprint_qualifying, sprint, qualifying, race)
CREATE OR REPLACE FUNCTION public.save_prediction(
  p_team_id UUID, 
  p_race_id TEXT, 
  p_stage TEXT, 
  p_type TEXT, 
  p_selections JSONB, 
  p_odds JSONB DEFAULT NULL
)
RETURNS public.user_predictions
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE 
  v_row public.user_predictions;
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN 
    RAISE EXCEPTION 'not authenticated'; 
  END IF;
  
  IF p_stage NOT IN ('sprint_qualifying','sprint','qualifying','race') THEN 
    RAISE EXCEPTION 'invalid stage'; 
  END IF;
  
  IF p_type NOT IN ('winner','podium','top10') THEN 
    RAISE EXCEPTION 'invalid type'; 
  END IF;
  
  IF jsonb_typeof(p_selections) <> 'array' THEN 
    RAISE EXCEPTION 'selections must be array'; 
  END IF;
  
  DELETE FROM public.user_predictions
  WHERE user_id = v_user_id AND team_id = p_team_id AND race_id = p_race_id AND stage = p_stage;
  
  INSERT INTO public.user_predictions(user_id, team_id, race_id, stage, type, selections, odds, updated_at)
  VALUES (v_user_id, p_team_id, p_race_id, p_stage, p_type, p_selections, p_odds, now())
  RETURNING * INTO v_row;
  
  RETURN v_row;
END $$;

-- Settle team predictions: compare aux résultats réels et attribue les points (par étape)
CREATE OR REPLACE FUNCTION public.settle_team_predictions(p_race_id TEXT, p_stage TEXT DEFAULT 'race')
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_result RECORD;
  v_pred RECORD;
  v_points INTEGER;
  v_i INT;
  v_pred_driver TEXT;
  v_actual_driver TEXT;
  v_pos_points INT[] := ARRAY[25,18,15,12,10,8,6,4,2,1];
BEGIN
  SELECT winner_id, top10_ids INTO v_result
  FROM public.race_results WHERE race_id = p_race_id AND stage = p_stage;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'no race results for race % stage %', p_race_id, p_stage;
  END IF;

  FOR v_pred IN
    SELECT tp.team_id, tp.type, tp.selections
    FROM public.team_predictions tp
    WHERE tp.race_id = p_race_id AND tp.stage = p_stage
  LOOP
    v_points := 0;

    IF v_pred.type = 'winner' THEN
      IF (v_pred.selections->>0) = v_result.winner_id THEN
        v_points := 25;
      END IF;
    ELSIF v_pred.type = 'podium' THEN
      FOR v_i IN 0..LEAST(jsonb_array_length(v_pred.selections) - 1, 2) LOOP
        v_pred_driver := v_pred.selections->>v_i;
        v_actual_driver := v_result.top10_ids->>v_i;
        IF v_pred_driver = v_actual_driver AND v_i < 3 THEN
          v_points := v_points + v_pos_points[v_i + 1];
        END IF;
      END LOOP;
    ELSIF v_pred.type = 'top10' THEN
      FOR v_i IN 0..LEAST(jsonb_array_length(v_pred.selections), jsonb_array_length(v_result.top10_ids)) - 1 LOOP
        v_pred_driver := v_pred.selections->>v_i;
        v_actual_driver := v_result.top10_ids->>v_i;
        IF v_pred_driver = v_actual_driver AND v_i < 10 THEN
          v_points := v_points + v_pos_points[v_i + 1];
        END IF;
      END LOOP;
    END IF;

    IF v_points > 0 THEN
      UPDATE public.team_members
      SET points = points + v_points
      WHERE team_id = v_pred.team_id;
    END IF;
  END LOOP;
END $$;

-- ============================================
-- NOTES FOR DEVELOPMENT
-- ============================================
-- 
-- To simulate being logged in as the test user, run:
--   SET app.current_user_id = '00000000-0000-0000-0000-000000000001';
--
-- Then auth.uid() will return that UUID for all subsequent queries.
--
-- RLS policies are NOT enabled to simplify local development.
-- RLS policies can be enabled for production access control.
-- ============================================
