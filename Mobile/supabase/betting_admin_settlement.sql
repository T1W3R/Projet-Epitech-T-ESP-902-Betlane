create or replace function public.settle_market(p_market uuid, p_winner_selection_ids uuid[])
returns void
language plpgsql
security definer
as $$
begin
  update public.betting_selections s
  set status = case when s.id = any(p_winner_selection_ids) then 'won' else 'lost' end
  where s.market_id = p_market and s.status in ('open','void');

  update public.betting_bets b
  set status = case when b.selection_id = any(p_winner_selection_ids) then 'won' else 'lost' end,
      settled_at = now()
  where b.market_id = p_market and b.status = 'pending';

  update public.betting_markets m
  set status = 'settled'
  where m.id = p_market;
end $$;


