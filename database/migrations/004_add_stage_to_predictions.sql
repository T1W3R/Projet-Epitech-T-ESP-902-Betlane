-- Migration: ajouter la colonne stage aux prédictions et race_results
-- Permet de parier sur chaque étape : sprint_qualifying, sprint, qualifying, race

-- 1. user_predictions : ajouter stage (défaut 'race' pour compat)
ALTER TABLE public.user_predictions
  ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'race'
  CHECK (stage IN ('sprint_qualifying','sprint','qualifying','race'));

-- Supprimer l'ancien index unique
DROP INDEX IF EXISTS idx_user_predictions_unique;

-- Nouveau : un seul pari par (user, team, race, stage)
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_predictions_unique
  ON public.user_predictions(user_id, team_id, race_id, stage);

-- 2. team_predictions : ajouter stage
ALTER TABLE public.team_predictions
  ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'race'
  CHECK (stage IN ('sprint_qualifying','sprint','qualifying','race'));

-- Supprimer l'ancien unique
ALTER TABLE public.team_predictions DROP CONSTRAINT IF EXISTS team_predictions_team_id_race_id_type_key;

-- Nouveau unique
CREATE UNIQUE INDEX IF NOT EXISTS idx_team_predictions_unique
  ON public.team_predictions(team_id, race_id, stage);

-- 3. race_results : ajouter stage (résultats par étape)
ALTER TABLE public.race_results
  ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'race';

ALTER TABLE public.race_results DROP CONSTRAINT IF EXISTS race_results_race_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_race_results_unique
  ON public.race_results(race_id, stage);

-- 4. Mettre à jour save_prediction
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

-- 5. Mettre à jour save_team_prediction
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
    RAISE EXCEPTION 'invalid type';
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

-- 6. settle_team_predictions : prendre en compte le stage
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
