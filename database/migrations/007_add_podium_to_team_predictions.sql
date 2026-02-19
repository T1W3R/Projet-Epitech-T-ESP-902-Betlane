-- Fix: ajouter 'podium' (Top 3) à la contrainte type de team_predictions

ALTER TABLE public.team_predictions DROP CONSTRAINT IF EXISTS team_predictions_type_check;
ALTER TABLE public.team_predictions ADD CONSTRAINT team_predictions_type_check
  CHECK (type IN ('winner', 'podium', 'top10'));
