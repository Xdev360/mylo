-- House visits, shared: the host invites people into one of their rooms;
-- everyone in the visit sees the same room, each other's Mylo walking
-- around, and the TV, lamp or room style as anyone sets them. Positions and
-- chat travel live over the visit's realtime channel; this row holds who,
-- where, the room's shared state and whether it is on or over.
create table if not exists public.house_visits (
  id uuid primary key default gen_random_uuid(),
  host uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  guests uuid[] not null,
  room text not null check (room in ('living', 'bedroom', 'gym', 'garden', 'kitchen')),
  activity text not null check (length(activity) between 1 and 40),
  status text not null default 'invited' check (status in ('invited', 'live', 'ended')),
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  ended_by uuid
);
create index if not exists house_visits_host on public.house_visits (host, created_at desc);
create index if not exists house_visits_guests on public.house_visits using gin (guests);
alter table public.house_visits enable row level security;
drop policy if exists hv_read on public.house_visits;
drop policy if exists hv_add on public.house_visits;
drop policy if exists hv_edit on public.house_visits;
create policy hv_read on public.house_visits for select to authenticated using (host = auth.uid() or auth.uid() = any(guests));
create policy hv_add on public.house_visits for insert to authenticated with check (host = auth.uid());
create policy hv_edit on public.house_visits for update to authenticated using (host = auth.uid() or auth.uid() = any(guests))
  with check (host = auth.uid() or auth.uid() = any(guests));
grant select, insert, update on public.house_visits to authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.house_visits; exception when duplicate_object then null; end;
end $$;

-- Tell the others when someone arrives, and when the visit ends.
create or replace function public.push_on_house_visit() returns trigger
language plpgsql security definer set search_path = public as $$
declare who uuid[]; me uuid := auth.uid();
begin
  who := array_remove(array_append(new.guests, new.host), coalesce(me, '00000000-0000-0000-0000-000000000000'::uuid));
  if tg_op = 'UPDATE' and old.status <> 'ended' and new.status = 'ended' then
    perform push_send(who, display_name_of(coalesce(new.ended_by, new.host)),
      case when old.status = 'invited' then new.activity || ' is cancelled.' else 'ended ' || lower(new.activity) || '.' end,
      '/visits/live/' || new.id, 'visit-' || new.id);
  elsif tg_op = 'UPDATE' and old.status = 'invited' and new.status = 'live' and me is not null and me <> new.host then
    perform push_send(array[new.host], display_name_of(me), 'is at your house for ' || lower(new.activity) || '. Tap to join.',
      '/visits/live/' || new.id, 'visit-' || new.id);
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists push_on_house_visit on public.house_visits;
create trigger push_on_house_visit after update on public.house_visits for each row execute function public.push_on_house_visit();
select 'ok' as done;
