-- Suggestions while typing a username to add a friend: usernames that start
-- with what was typed, or names that contain it. Never yourself, never
-- someone blocked either way. Two letters at least, eight results at most.
create or replace function public.search_people(p_q text)
returns table (id uuid, username text, display_name text, friend text)
language sql stable security definer set search_path = public as $$
  with q as (select lower(regexp_replace(coalesce(p_q, ''), '^@', '')) as t)
  select p.id, p.username, p.display_name,
    (select case when f.status = 'accepted' then 'friends' when f.requested_by = auth.uid() then 'sent' else 'incoming' end
       from public.friendships f
      where f.a = least(p.id, auth.uid()) and f.b = greatest(p.id, auth.uid())) as friend
  from public.profiles p, q
  where auth.uid() is not null and length(q.t) >= 2 and p.id <> auth.uid()
    and p.username is not null and p.disabled_at is null
    and (lower(p.username) like q.t || '%' or lower(coalesce(p.display_name, '')) like '%' || q.t || '%')
    and not public.is_blocked(auth.uid(), p.id)
  order by (lower(p.username) like q.t || '%') desc, length(p.username), p.username
  limit 8;
$$;
revoke all on function public.search_people(text) from public, anon;
grant execute on function public.search_people(text) to authenticated;
