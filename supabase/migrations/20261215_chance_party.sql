-- Group Chance: every pick of a round, once all p_need players have picked,
-- and only to someone who picked in it.
create or replace function public.chance_reveal_all(p_game text, p_round int, p_need int)
returns table (user_id uuid, pick text)
language sql stable security definer set search_path = public as $$
  select c.user_id, c.pick from chance_picks c
   where c.game_id = p_game and c.round = p_round
     and (select count(*) from chance_picks x where x.game_id = p_game and x.round = p_round) >= greatest(p_need, 2)
     and exists (select 1 from chance_picks y where y.game_id = p_game and y.round = p_round and y.user_id = auth.uid());
$$;
grant execute on function public.chance_reveal_all(text, int, int) to authenticated;
select 'ok' as done;
