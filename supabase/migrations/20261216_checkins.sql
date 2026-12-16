-- Check-ins: a photo you post into a room (not a goal proof). Everyone in the
-- room sees them one at a time and can react; the poster gets notified.
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  photo_url text not null,
  caption text check (caption is null or length(caption) <= 140),
  created_at timestamptz not null default now()
);
create index if not exists checkins_room_at on public.checkins (room_id, created_at desc);

create table if not exists public.checkin_reactions (
  checkin_id uuid not null references public.checkins(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji text not null check (length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (checkin_id, user_id, emoji)
);

create or replace function public.in_room(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members m where m.room_id = p_room and m.user_id = auth.uid() and m.archived_at is null)
$$;
grant execute on function public.in_room(uuid) to authenticated;

alter table public.checkins enable row level security;
alter table public.checkin_reactions enable row level security;
drop policy if exists checkins_read on public.checkins;
drop policy if exists checkins_add on public.checkins;
drop policy if exists checkins_del on public.checkins;
create policy checkins_read on public.checkins for select to authenticated using (in_room(room_id));
create policy checkins_add on public.checkins for insert to authenticated with check (user_id = auth.uid() and in_room(room_id));
create policy checkins_del on public.checkins for delete to authenticated using (user_id = auth.uid());

drop policy if exists checkin_rx_read on public.checkin_reactions;
drop policy if exists checkin_rx_own on public.checkin_reactions;
create policy checkin_rx_read on public.checkin_reactions for select to authenticated
  using (exists (select 1 from checkins c where c.id = checkin_id and in_room(c.room_id)));
create policy checkin_rx_own on public.checkin_reactions for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from checkins c where c.id = checkin_id and in_room(c.room_id)));
grant select, insert, delete on public.checkins, public.checkin_reactions to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.checkins; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.checkin_reactions; exception when duplicate_object then null; end;
end $$;

-- A new check-in tells the room; a reaction tells the poster.
create or replace function public.push_on_checkin() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_who uuid[]; v_room text;
begin
  select coalesce(title, 'your room') into v_room from rooms where id = new.room_id;
  select array_agg(user_id) into v_who from room_members where room_id = new.room_id and archived_at is null and user_id <> new.user_id;
  if v_who is not null then
    perform push_send(v_who, display_name_of(new.user_id) || ' checked in', coalesce(nullif(new.caption, ''), 'New photo in ' || v_room),
      '/chats/' || new.room_id || '?view=checkins', 'room-checkin-' || new.room_id);
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists push_on_checkin on public.checkins;
create trigger push_on_checkin after insert on public.checkins for each row execute function public.push_on_checkin();

create or replace function public.push_on_checkin_rx() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_room uuid;
begin
  select user_id, room_id into v_author, v_room from checkins where id = new.checkin_id;
  if v_author is null or v_author = new.user_id then return new; end if;
  perform push_send(array[v_author], display_name_of(new.user_id), 'reacted to your check-in',
    '/chats/' || v_room || '?view=checkins', 'checkin-' || new.checkin_id);
  return new;
exception when others then return new;
end $$;
drop trigger if exists push_on_checkin_rx on public.checkin_reactions;
create trigger push_on_checkin_rx after insert on public.checkin_reactions for each row execute function public.push_on_checkin_rx();

select 'ok' as done;
