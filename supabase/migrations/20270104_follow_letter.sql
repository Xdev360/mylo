-- "Mylo has 0 followers": a letter to everyone, asking them to follow on X.
-- Nothing is given for it. Running it again only reaches people who have not
-- had it. It does not send anything until it is called.
create or replace function public.send_follow_letter() returns int
language plpgsql security definer set search_path = public as $$
declare x record; n int := 0;
begin
  for x in
    insert into letters (slug, user_id, role)
      select 'follow-x', p.id, 'friend' from profiles p join auth.users u on u.id = p.id where p.disabled_at is null
    on conflict (slug, user_id) do nothing returning user_id
  loop
    n := n + 1;
    perform push_send(array[x.user_id], 'Mylo has 0 followers', 'He is being brave about it. Tap to see.', '/letter/follow', 'letter-follow-x');
  end loop;
  return n;
end $$;
revoke all on function public.send_follow_letter() from public, anon, authenticated;
