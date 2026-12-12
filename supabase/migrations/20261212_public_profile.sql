-- Anyone with a profile link (signed in or not) can see the public part of
-- a profile: name, username, photo, badge and Mylo look. Nothing else.
create or replace function public.public_profile(p_username text)
returns table(id uuid, username text, display_name text, avatar_url text, badge text, look jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.badge, p.look
  from profiles p
  where lower(p.username) = lower(p_username) and p.disabled_at is null and p.banned_at is null
  limit 1
$$;
revoke all on function public.public_profile(text) from public;
grant execute on function public.public_profile(text) to anon, authenticated;
