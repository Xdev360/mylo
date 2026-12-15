-- The Testers room: everyone is in it, new sign-ups join it, and Mylo
-- welcomes them in its chat. Owned by the founder's account.
create or replace function public.testers_room() returns uuid
language sql stable security definer set search_path = public as $$
  select r.id from public.rooms r join public.profiles p on p.id = r.created_by
   where r.kind = 'space' and r.title = 'Testers' and p.username = 'xbigx' order by r.created_at limit 1;
$$;

do $$
declare owner uuid := (select id from public.profiles where username = 'xbigx'); sp uuid; gp uuid;
begin
  sp := public.testers_room();
  if sp is null then
    insert into public.rooms (code, created_by, kind, title, blurb)
      values (public.gen_room_code(), owner, 'space', 'Testers', 'Everyone testing Mylo. Drop any bug you find here.') returning id into sp;
    insert into public.rooms (code, created_by, kind, title, parent_room_id)
      values (public.gen_room_code(), owner, 'group', 'Testers', sp) returning id into gp;
  else
    select id into gp from public.rooms where parent_room_id = sp and kind = 'group' limit 1;
  end if;
  insert into public.room_members (room_id, user_id, role)
    select v.r, p.id, case when p.id = owner then 'owner' else 'member' end
      from public.profiles p cross join (values (sp), (gp)) v(r)
     where p.disabled_at is null
    on conflict (room_id, user_id) do update set archived_at = null;
  if not exists (select 1 from public.messages where room_id = gp and payload->>'as' = 'mylo') then
    insert into public.messages (room_id, from_id, kind, body, payload) values (gp, owner, 'text',
      'Welcome to the Testers group! You''re one of the first people using Mylo, so you get to break things before anyone else. Found a bug, something odd, or an idea? Drop it here with a screenshot if you can. Every message gets read.',
      '{"as":"mylo"}'::jsonb);
  end if;
end $$;

-- Every new sign-up joins the Testers room and its chat.
create or replace function public.join_testers() returns trigger
language plpgsql security definer set search_path = public as $$
declare sp uuid := public.testers_room(); gp uuid;
begin
  if sp is null then return new; end if;
  select id into gp from public.rooms where parent_room_id = sp and kind = 'group' limit 1;
  insert into public.room_members (room_id, user_id, role) values (sp, new.id, 'member') on conflict (room_id, user_id) do nothing;
  if gp is not null then insert into public.room_members (room_id, user_id, role) values (gp, new.id, 'member') on conflict (room_id, user_id) do nothing; end if;
  return new;
end $$;
drop trigger if exists profiles_join_testers on public.profiles;
create trigger profiles_join_testers after insert on public.profiles for each row execute function public.join_testers();
