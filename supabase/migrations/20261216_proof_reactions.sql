-- Check-ins are the proof photos people take when they tick a task. Room
-- mates react to them; the owner is notified.
create table if not exists public.proof_reactions (
  proof_id uuid not null references public.proofs(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji text not null check (length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (proof_id, user_id, emoji)
);
alter table public.proof_reactions enable row level security;
drop policy if exists proof_rx_read on public.proof_reactions;
drop policy if exists proof_rx_own on public.proof_reactions;
create policy proof_rx_read on public.proof_reactions for select to authenticated
  using (exists (select 1 from proofs p where p.id = proof_id and (p.user_id = auth.uid() or share_room_with(p.user_id))));
create policy proof_rx_own on public.proof_reactions for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from proofs p where p.id = proof_id and (p.user_id = auth.uid() or share_room_with(p.user_id))));
grant select, insert, delete on public.proof_reactions to authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.proof_reactions; exception when duplicate_object then null; end;
end $$;

create or replace function public.push_on_proof_rx() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_title text;
begin
  select user_id, title into v_owner, v_title from proofs where id = new.proof_id;
  if v_owner is null or v_owner = new.user_id then return new; end if;
  perform push_send(array[v_owner], display_name_of(new.user_id), 'reacted to your check-in: ' || left(coalesce(v_title, ''), 80),
    '/chats', 'proof-' || new.proof_id);
  return new;
exception when others then return new;
end $$;
drop trigger if exists push_on_proof_rx on public.proof_reactions;
create trigger push_on_proof_rx after insert on public.proof_reactions for each row execute function public.push_on_proof_rx();
select 'ok' as done;
