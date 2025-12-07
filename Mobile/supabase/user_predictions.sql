create table if not exists public.user_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  race_id text not null,
  type text not null check (type in ('winner','podium','top10')),
  selections jsonb not null,
  odds jsonb,
  status text not null default 'pending' check (status in ('pending','settled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_user_predictions_unique
  on public.user_predictions(user_id, team_id, race_id, type);

alter table public.user_predictions enable row level security;

create policy "predictions readable by owner"
  on public.user_predictions for select
  using (auth.uid() = user_id);

create policy "predictions upsert by owner"
  on public.user_predictions for insert with check (auth.uid() = user_id);

create policy "predictions update by owner"
  on public.user_predictions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.save_prediction(p_team_id uuid, p_race_id text, p_type text, p_selections jsonb, p_odds jsonb default null)
returns public.user_predictions
language plpgsql security definer as $$
declare v_row public.user_predictions;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_type not in ('winner','podium','top10') then raise exception 'invalid type'; end if;
  if jsonb_typeof(p_selections) <> 'array' then raise exception 'selections must be array'; end if;
  insert into public.user_predictions(user_id, team_id, race_id, type, selections, odds, updated_at)
  values (auth.uid(), p_team_id, p_race_id, p_type, p_selections, p_odds, now())
  on conflict (user_id, team_id, race_id, type)
  do update set selections = excluded.selections, odds = excluded.odds, updated_at = now()
  returning * into v_row;
  return v_row;
end $$;


