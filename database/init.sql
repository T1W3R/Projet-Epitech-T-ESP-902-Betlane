-- ============================================
-- F1 Mates Database Initialization Script
-- Migrated from Supabase to local PostgreSQL
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- AUTH STUB: Simulate Supabase Auth
-- ============================================

-- Create auth schema to mimic Supabase structure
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
  joined_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY(team_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.team_rankings (
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  bet_key TEXT NOT NULL,
  items JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY(team_id, bet_key)
);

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
-- USER PREDICTIONS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.user_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  race_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('winner','podium','top10')),
  selections JSONB NOT NULL,
  odds JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','settled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_predictions_unique
  ON public.user_predictions(user_id, team_id, race_id, type);

-- Save prediction function
CREATE OR REPLACE FUNCTION public.save_prediction(
  p_team_id UUID, 
  p_race_id TEXT, 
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
  
  IF p_type NOT IN ('winner','podium','top10') THEN 
    RAISE EXCEPTION 'invalid type'; 
  END IF;
  
  IF jsonb_typeof(p_selections) <> 'array' THEN 
    RAISE EXCEPTION 'selections must be array'; 
  END IF;
  
  INSERT INTO public.user_predictions(user_id, team_id, race_id, type, selections, odds, updated_at)
  VALUES (v_user_id, p_team_id, p_race_id, p_type, p_selections, p_odds, now())
  ON CONFLICT (user_id, team_id, race_id, type)
  DO UPDATE SET selections = EXCLUDED.selections, odds = EXCLUDED.odds, updated_at = now()
  RETURNING * INTO v_row;
  
  RETURN v_row;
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
-- In production with Supabase, RLS would handle access control.
-- ============================================
