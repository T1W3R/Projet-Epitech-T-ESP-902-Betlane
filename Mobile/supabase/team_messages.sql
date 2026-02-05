create table if not exists public.team_messages (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists team_messages_team_created_idx
  on public.team_messages(team_id, created_at desc);

alter publication supabase_realtime add table public.team_messages;


