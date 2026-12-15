-- Proof of a ticked task: the photo someone took when they ticked it. Shown on
-- their profile with a little card of the task. Readable by them and anyone
-- they share a room with; the photos sit in the public vibe bucket.
create table if not exists public.proofs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id text not null,
  day date not null,
  title text not null,
  tag text,
  photo_url text not null,
  created_at timestamptz not null default now(),
  unique (user_id, item_id, day)
);
alter table public.proofs enable row level security;
drop policy if exists proofs_read on public.proofs;
create policy proofs_read on public.proofs for select to authenticated
  using (user_id = (select auth.uid()) or share_room_with(user_id));
drop policy if exists proofs_write on public.proofs;
create policy proofs_write on public.proofs for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists proofs_update on public.proofs;
create policy proofs_update on public.proofs for update to authenticated using (user_id = (select auth.uid()));
drop policy if exists proofs_delete on public.proofs;
create policy proofs_delete on public.proofs for delete to authenticated using (user_id = (select auth.uid()));
create index if not exists proofs_user_day on public.proofs (user_id, day desc);
grant select, insert, update, delete on public.proofs to authenticated;
select 'ok' as done;
