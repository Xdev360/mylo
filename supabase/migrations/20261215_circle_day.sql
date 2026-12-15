-- Today's counts for the race bar and the leaderboard. Only counts: titles of
-- anyone's tasks never leave their account. Mirrors dayThings() in lib/goals.ts.
create or replace function public._day_counts(p_users uuid[], p_day date)
returns table (user_id uuid, done int, total int)
language sql stable security definer set search_path = public as $$
  with g as (
    select a.user_id,
      coalesce(a.meta->>'repeat', a.item->>'repeat', 'once') as rep,
      coalesce(a.meta->>'date', a.item->>'date') as d,
      coalesce((a.item->>'done')::boolean, false) as done,
      coalesce(a.meta->'log', '[]'::jsonb) as log,
      coalesce(a.meta->'days', a.item->'days', '[]'::jsonb) as days,
      coalesce((a.meta->>'hidden')::boolean, false) as hidden
    from public.app_items a
    where a.user_id = any(p_users) and not a.deleted
  )
  select user_id,
    (count(*) filter (where (rep = 'once' and done) or (rep <> 'once' and log ? p_day::text)))::int,
    count(*)::int
  from g
  where not hidden and (
    (rep = 'once' and d = p_day::text)
    or (rep <> 'once' and not done and d <= p_day::text
        and (rep = 'daily' or (rep = 'days' and days @> to_jsonb(extract(isodow from p_day)::int - 1))))
  )
  group by user_id;
$$;
revoke all on function public._day_counts(uuid[], date) from public, anon, authenticated;

-- You and everyone you share a room or chat with.
create or replace function public.circle_day(p_day date)
returns table (user_id uuid, username text, display_name text, avatar_url text, look jsonb, done int, total int)
language sql stable security definer set search_path = public as $$
  with circle as (
    select rm2.user_id from public.room_members rm
      join public.room_members rm2 on rm2.room_id = rm.room_id and rm2.archived_at is null
     where rm.user_id = auth.uid() and rm.archived_at is null
    union select auth.uid()
  ), ids as (select array_agg(distinct user_id) a from circle)
  select p.id, p.username, p.display_name, p.avatar_url, p.look::jsonb, coalesce(c.done, 0), coalesce(c.total, 0)
    from public.profiles p
    join (select distinct user_id from circle) ci on ci.user_id = p.id
    left join public._day_counts((select a from ids), p_day) c on c.user_id = p.id
   where auth.uid() is not null and p.disabled_at is null
     and (p.id = auth.uid() or not public.is_blocked(auth.uid(), p.id));
$$;
revoke all on function public.circle_day(date) from public, anon;
grant execute on function public.circle_day(date) to authenticated;

-- One room's members (a group chat resolves to its room).
create or replace function public.room_day(p_room uuid, p_day date)
returns table (user_id uuid, username text, display_name text, avatar_url text, look jsonb, done int, total int)
language plpgsql stable security definer set search_path = public as $$
declare rid uuid := p_room; par uuid;
begin
  select parent_room_id into par from public.rooms where id = p_room and kind = 'group';
  if par is not null then rid := par; end if;
  if not exists (select 1 from public.room_members where room_id = rid and user_id = auth.uid() and archived_at is null) then return; end if;
  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.look::jsonb, coalesce(c.done, 0), coalesce(c.total, 0)
      from public.room_members m join public.profiles p on p.id = m.user_id
      left join public._day_counts(array(select user_id from public.room_members where room_id = rid and archived_at is null), p_day) c on c.user_id = p.id
     where m.room_id = rid and m.archived_at is null and p.disabled_at is null;
end $$;
revoke all on function public.room_day(uuid, date) from public, anon;
grant execute on function public.room_day(uuid, date) to authenticated;
notify pgrst, 'reload schema';
