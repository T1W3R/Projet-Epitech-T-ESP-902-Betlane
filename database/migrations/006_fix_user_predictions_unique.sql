-- Fix: contrainte unique user_predictions et upsert atomique
-- Corrige l'erreur "duplicate key value violates unique constraint idx_user_predictions_unique"

-- 1. Supprimer l'ancien index (peut être sur type ou stage)
DROP INDEX IF EXISTS idx_user_predictions_unique;

-- 2. Supprimer les doublons : garder la ligne la plus récente par (user_id, team_id, race_id, stage)
DELETE FROM public.user_predictions a
USING public.user_predictions b
WHERE a.user_id = b.user_id AND a.team_id = b.team_id AND a.race_id = b.race_id AND a.stage = b.stage
  AND a.updated_at < b.updated_at;

-- 3. Recréer l'index unique sur (user_id, team_id, race_id, stage)
CREATE UNIQUE INDEX idx_user_predictions_unique
  ON public.user_predictions(user_id, team_id, race_id, stage);

-- 4. save_prediction avec INSERT ON CONFLICT (upsert atomique)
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

  INSERT INTO public.user_predictions(user_id, team_id, race_id, stage, type, selections, odds, updated_at)
  VALUES (v_user_id, p_team_id, p_race_id, p_stage, p_type, p_selections, p_odds, now())
  ON CONFLICT (user_id, team_id, race_id, stage)
  DO UPDATE SET type = EXCLUDED.type, selections = EXCLUDED.selections, odds = EXCLUDED.odds, updated_at = now()
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;
