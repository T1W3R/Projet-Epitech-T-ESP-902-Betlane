alter table public.team_messages enable row level security;

create policy "team members can read"
  on public.team_messages for select
  using (
    exists (
      select 1 from public.team_members m
      where m.team_id = team_messages.team_id
        and m.user_id = auth.uid()
    )
  );

create policy "team members can insert"
  on public.team_messages for insert
  with check (
    exists (
      select 1 from public.team_members m
      where m.team_id = team_messages.team_id
        and m.user_id = auth.uid()
    )
  );


