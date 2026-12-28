-- The leaderboard over a stretch of days (this week, this month), for everyone
-- you share a room or chat with, or one room. Counts only, never titles.
create or replace function public.circle_board(p_from date, p_to date, p_room uuid default null)
returns table (user_id uuid, username text, display_name text, avatar_url text, look jsonb, done int, total int)
language plpgsql stable security definer set search_path = public as $$
declare ids uuid[]; rid uuid := p_room; par uuid;
begin
  if auth.uid() is null or p_to < p_from or p_to - p_from > 31 then return; end if;
  if p_room is not null then
    select r.parent_room_id into par from rooms r where r.id = p_room and r.kind = 'group';
    if par is not null then rid := par; end if;
    if not exists (select 1 from room_members m where m.room_id = rid and m.user_id = auth.uid() and m.archived_at is null) then return; end if;
    ids := array(select m.user_id from room_members m where m.room_id = rid and m.archived_at is null);
  else
    ids := array(select distinct b.user_id from room_members a join room_members b on b.room_id = a.room_id and b.archived_at is null
                  where a.user_id = auth.uid() and a.archived_at is null union select auth.uid());
  end if;
  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.look::jsonb, coalesce(c.done, 0)::int, coalesce(c.total, 0)::int
      from profiles p
      left join (select k.user_id uid, sum(k.done) done, sum(k.total) total
                   from generate_series(p_from, p_to, interval '1 day') d
                   cross join lateral _day_counts(ids, d::date) k group by k.user_id) c on c.uid = p.id
     where p.id = any(ids) and p.disabled_at is null and (p.id = auth.uid() or not is_blocked(auth.uid(), p.id));
end $$;
revoke all on function public.circle_board(date, date, uuid) from public, anon;
grant execute on function public.circle_board(date, date, uuid) to authenticated;
notify pgrst, 'reload schema';
