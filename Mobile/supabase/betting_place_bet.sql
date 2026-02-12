create or replace function public.place_bet(p_market uuid, p_selection uuid, p_cadillac numeric)
returns public.betting_bets
language plpgsql
security definer
as $$
declare
  v_odds numeric(6,2);
  v_row public.betting_bets;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform 1 from public.betting_markets m where m.id=p_market and m.status='open';
  if not found then raise exception 'market closed'; end if;
  select s.odds_decimal into v_odds from public.betting_selections s where s.id=p_selection and s.market_id=p_market and s.status='open';
  if v_odds is null then raise exception 'invalid selection'; end if;
  insert into public.betting_bets(user_id, market_id, selection_id, cadillac, potential_return)
  values (auth.uid(), p_market, p_selection, p_cadillac, p_cadillac * v_odds)
  returning * into v_row;
  return v_row;
end $$;


