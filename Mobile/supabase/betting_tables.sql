create table if not exists public.betting_markets (
  id uuid primary key default gen_random_uuid(),
  race_id text not null,
  type text not null check (type in ('winner','podium','top10')),
  status text not null default 'open' check (status in ('open','suspended','settled')),
  created_at timestamptz not null default now()
);

create table if not exists public.betting_selections (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references public.betting_markets(id) on delete cascade,
  driver_id text not null,
  name text not null,
  odds_decimal numeric(6,2) not null check (odds_decimal >= 1.01),
  status text not null default 'open' check (status in ('open','void','won','lost'))
);

create table if not exists public.betting_bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  market_id uuid not null references public.betting_markets(id) on delete cascade,
  selection_id uuid not null references public.betting_selections(id) on delete cascade,
  cadillac numeric(10,2) not null check (cadillac > 0),
  potential_return numeric(12,2) not null,
  status text not null default 'pending' check (status in ('pending','won','lost','void','refunded')),
  placed_at timestamptz not null default now(),
  settled_at timestamptz
);

create index if not exists idx_markets_race_type on public.betting_markets(race_id, type);
create index if not exists idx_selections_market on public.betting_selections(market_id);
create index if not exists idx_bets_user on public.betting_bets(user_id, placed_at desc);
create index if not exists idx_bets_market on public.betting_bets(market_id);


