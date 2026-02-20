-- Migration: add team_predictions table and save_team_prediction function

CREATE TABLE IF NOT EXISTS public.team_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  race_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('winner','top10')),
  selections JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(team_id, race_id, type)
);

CREATE INDEX IF NOT EXISTS idx_team_predictions_team_race ON public.team_predictions(team_id, race_id);

CREATE OR REPLACE FUNCTION public.save_team_prediction(
  p_team_id UUID,
  p_race_id TEXT,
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

  IF p_type NOT IN ('winner','top10') THEN
    RAISE EXCEPTION 'invalid type (winner or top10 only)';
  END IF;

  IF jsonb_typeof(p_selections) <> 'array' THEN
    RAISE EXCEPTION 'selections must be array';
  END IF;

  INSERT INTO public.team_predictions(team_id, race_id, type, selections, updated_at)
  VALUES (p_team_id, p_race_id, p_type, p_selections, now())
  ON CONFLICT (team_id, race_id, type)
  DO UPDATE SET selections = EXCLUDED.selections, updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END $$;
