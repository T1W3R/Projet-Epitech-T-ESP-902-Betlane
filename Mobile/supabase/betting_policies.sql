alter table public.betting_markets enable row level security;
alter table public.betting_selections enable row level security;
alter table public.betting_bets enable row level security;

create policy "markets readable" on public.betting_markets for select using (true);
create policy "selections readable" on public.betting_selections for select using (true);
create policy "bets readable by owner" on public.betting_bets for select using (auth.uid() = user_id);
create policy "user can place bet on open market" on public.betting_bets for insert with check (
  auth.uid() = user_id and
  exists (
    select 1 from public.betting_markets m
    where m.id = market_id and m.status = 'open'
  ) and
  exists (
    select 1 from public.betting_selections s
    where s.id = selection_id and s.status = 'open'
  )
);


