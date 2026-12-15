-- Saving your Mylo look to your account, through one function, so a direct
-- table update that fails quietly can't leave friends seeing the default Mylo.
create or replace function public.set_my_look(p_look jsonb) returns void
language sql security definer set search_path = public as $$
  update profiles set look = p_look where id = auth.uid() and p_look is not null and jsonb_typeof(p_look) = 'object';
$$;
revoke all on function public.set_my_look(jsonb) from public;
grant execute on function public.set_my_look(jsonb) to authenticated;
select 'ok' as done;
