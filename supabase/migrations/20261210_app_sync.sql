-- Mylo app: tasks, goals, journal and rewards saved to the account.
-- Additive only: two new tables and one function. Nothing existing is changed.

create table if not exists public.app_items (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null,
  item       jsonb not null,
  meta       jsonb not null default '{}'::jsonb,
  shared     boolean not null default false,
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists app_items_shared_idx on public.app_items (user_id) where shared and not deleted;

create table if not exists public.app_state (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  journal    jsonb not null default '{}'::jsonb,
  rewards    jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_items enable row level security;
alter table public.app_state enable row level security;

drop policy if exists app_items_owner on public.app_items;
create policy app_items_owner on public.app_items
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists app_state_owner on public.app_state;
create policy app_state_owner on public.app_state
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.app_items to authenticated;
grant select, insert, update, delete on public.app_state to authenticated;

-- What the people in a room have chosen to share with it. Only someone who is
-- in the room can ask, and only shared, undeleted things come back. Private
-- goals never leave their owner.
create or replace function public.room_shared_items(p_room_id uuid)
returns table (user_id uuid, id text, item jsonb, meta jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.user_id, i.id, i.item, i.meta, i.updated_at
  from public.app_items i
  join public.room_members m on m.user_id = i.user_id and m.room_id = p_room_id and m.archived_at is null
  where i.shared and not i.deleted
    and exists (select 1 from public.room_members me
                where me.room_id = p_room_id and me.user_id = auth.uid() and me.archived_at is null);
$$;
revoke all on function public.room_shared_items(uuid) from public, anon;
grant execute on function public.room_shared_items(uuid) to authenticated;
