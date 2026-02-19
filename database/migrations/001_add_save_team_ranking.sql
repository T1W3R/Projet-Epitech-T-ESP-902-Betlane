-- Migration: add save_team_ranking RPC for team_rankings upsert
-- Run with: psql -U f1mates -d f1mates -f database/migrations/001_add_save_team_ranking.sql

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
