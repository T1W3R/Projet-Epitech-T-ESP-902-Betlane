create extension if not exists "uuid-ossp";

create table if not exists public.teams (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  description text,
  logo_id text,
  is_open boolean not null default true,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamp with time zone default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  joined_at timestamp with time zone default now(),
  primary key(team_id, user_id)
);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;

drop policy if exists "read teams" on public.teams;
create policy "read teams" on public.teams for select using (true);
drop policy if exists "insert own team" on public.teams;
create policy "insert own team" on public.teams for insert with check (auth.uid() = owner_id);
drop policy if exists "update own team" on public.teams;
create policy "update own team" on public.teams for update using (auth.uid() = owner_id);
drop policy if exists "delete own team" on public.teams;
create policy "delete own team" on public.teams for delete using (auth.uid() = owner_id);

drop policy if exists "read memberships" on public.team_members;
create policy "read memberships" on public.team_members for select using (auth.uid() = user_id);
drop policy if exists "self join" on public.team_members;
create policy "self join" on public.team_members for insert with check (auth.uid() = user_id);
drop policy if exists "self leave" on public.team_members;
create policy "self leave" on public.team_members for delete using (auth.uid() = user_id);

create or replace function public.create_team(
  p_name text,
  p_description text default null,
  p_logo_id text default null,
  p_is_open boolean default true
) returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team public.teams;
begin
  insert into public.teams(name, description, logo_id, is_open, owner_id)
  values (p_name, p_description, p_logo_id, coalesce(p_is_open, true), auth.uid())
  returning * into v_team;

  insert into public.team_members(team_id, user_id, role)
  values (v_team.id, auth.uid(), 'owner')
  on conflict do nothing;

  return v_team;
end;
$$;

create table if not exists public.team_rankings (
  team_id uuid not null references public.teams(id) on delete cascade,
  bet_key text not null,
  items jsonb not null,
  updated_at timestamp with time zone default now(),
  primary key(team_id, bet_key)
);

alter table public.team_rankings enable row level security;

drop policy if exists "read team rankings" on public.team_rankings;
create policy "read team rankings" on public.team_rankings for select using (
  exists(select 1 from public.team_members m where m.team_id = team_id and m.user_id = auth.uid())
);
drop policy if exists "upsert team rankings" on public.team_rankings;
create policy "upsert team rankings" on public.team_rankings for insert with check (
  exists(select 1 from public.team_members m where m.team_id = team_id and m.user_id = auth.uid())
);
drop policy if exists "update team rankings" on public.team_rankings;
create policy "update team rankings" on public.team_rankings for update using (
  exists(select 1 from public.team_members m where m.team_id = team_id and m.user_id = auth.uid())
);

create table if not exists public.team_messages (
  id uuid primary key default uuid_generate_v4(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamp with time zone default now()
);

create index if not exists idx_team_messages_team_time on public.team_messages(team_id, created_at desc);

alter table public.team_messages enable row level security;

drop policy if exists "read team messages" on public.team_messages;
create policy "read team messages" on public.team_messages for select using (
  exists(select 1 from public.team_members m where m.team_id = team_id and m.user_id = auth.uid())
);
drop policy if exists "insert team messages" on public.team_messages;
create policy "insert team messages" on public.team_messages for insert with check (
  exists(select 1 from public.team_members m where m.team_id = team_id and m.user_id = auth.uid())
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'team_messages'
  ) then
    alter publication supabase_realtime add table public.team_messages;
  end if;
end$$;


