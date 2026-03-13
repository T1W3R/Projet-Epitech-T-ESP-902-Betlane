-- Fix: créer les fonctions save_prediction et save_team_prediction avec le paramètre stage
-- À exécuter si l'erreur "function does not exist" apparaît

-- 0. Supprimer les anciennes fonctions (4 params sans stage)
DROP FUNCTION IF EXISTS public.save_prediction(uuid, text, text, jsonb, jsonb);
DROP FUNCTION IF EXISTS public.save_prediction(uuid, text, text, jsonb);
DROP FUNCTION IF EXISTS public.save_team_prediction(uuid, text, text, jsonb);

-- 1. Ajouter la colonne stage si elle n'existe pas
ALTER TABLE public.user_predictions ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'race';
ALTER TABLE public.team_predictions ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'race';

-- 2. save_prediction (6 params: team_id, race_id, stage, type, selections, odds)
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
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF p_stage NOT IN ('sprint_qualifying','sprint','qualifying','race') THEN RAISE EXCEPTION 'invalid stage'; END IF;
  IF p_type NOT IN ('winner','podium','top10') THEN RAISE EXCEPTION 'invalid type'; END IF;
  IF jsonb_typeof(p_selections) <> 'array' THEN RAISE EXCEPTION 'selections must be array'; END IF;

  DELETE FROM public.user_predictions
  WHERE user_id = v_user_id AND team_id = p_team_id AND race_id = p_race_id AND stage = p_stage;

  INSERT INTO public.user_predictions(user_id, team_id, race_id, stage, type, selections, odds, updated_at)
  VALUES (v_user_id, p_team_id, p_race_id, p_stage, p_type, p_selections, p_odds, now())
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;

-- 3. save_team_prediction (5 params: team_id, race_id, stage, type, selections)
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
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.team_members WHERE team_id = p_team_id AND user_id = v_user_id) THEN
    RAISE EXCEPTION 'not a member of this team';
  END IF;
  IF p_stage NOT IN ('sprint_qualifying','sprint','qualifying','race') THEN RAISE EXCEPTION 'invalid stage'; END IF;
  IF p_type NOT IN ('winner','podium','top10') THEN RAISE EXCEPTION 'invalid type'; END IF;
  IF jsonb_typeof(p_selections) <> 'array' THEN RAISE EXCEPTION 'selections must be array'; END IF;

  DELETE FROM public.team_predictions
  WHERE team_id = p_team_id AND race_id = p_race_id AND stage = p_stage;

  INSERT INTO public.team_predictions(team_id, race_id, stage, type, selections, updated_at)
  VALUES (p_team_id, p_race_id, p_stage, p_type, p_selections, now())
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;
