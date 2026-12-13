-- Dares between friends and room members, on the account (13 Dec 2026).
create table if not exists public.dares (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  proof boolean not null default true,
  hours int not null default 24 check (hours between 1 and 168),
  status text not null default 'offered' check (status in ('offered', 'active', 'done', 'declined', 'cancelled')),
  proof_url text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  done_at timestamptz,
  check (from_user <> to_user)
);
create index if not exists dares_to on public.dares (to_user, created_at desc);
create index if not exists dares_from on public.dares (from_user, created_at desc);
alter table public.dares enable row level security;
drop policy if exists dares_read on public.dares;
drop policy if exists dares_send on public.dares;
create policy dares_read on public.dares for select using (auth.uid() in (from_user, to_user));
create policy dares_send on public.dares for insert with check (
  from_user = auth.uid() and status = 'offered' and not public.is_blocked(from_user, to_user)
  and (public.are_friends(from_user, to_user) or public.share_room(from_user, to_user))
);
grant select, insert on public.dares to authenticated;

-- Only the moves a dare can make: the one dared accepts, declines or finishes
-- it (with proof when asked); the one who sent it can take it back while offered.
create or replace function public.dare_respond(p_id uuid, p_action text, p_proof_url text default null)
returns text language plpgsql security definer set search_path = public as $$
declare d dares%rowtype;
begin
  select * into d from dares where id = p_id for update;
  if not found then return 'missing'; end if;
  if p_action = 'cancel' and d.from_user = auth.uid() and d.status = 'offered' then
    update dares set status = 'cancelled' where id = p_id; return 'cancelled';
  end if;
  if d.to_user <> auth.uid() then return 'not yours'; end if;
  if p_action = 'accept' and d.status = 'offered' then
    if now() > d.created_at + make_interval(hours => d.hours) then return 'expired'; end if;
    update dares set status = 'active', accepted_at = now() where id = p_id; return 'active';
  elsif p_action = 'decline' and d.status in ('offered', 'active') then
    update dares set status = 'declined' where id = p_id; return 'declined';
  elsif p_action = 'done' and d.status in ('offered', 'active') then
    if d.proof and coalesce(p_proof_url, '') = '' then return 'needs proof'; end if;
    update dares set status = 'done', done_at = now(), proof_url = nullif(p_proof_url, ''), accepted_at = coalesce(accepted_at, now()) where id = p_id; return 'done';
  end if;
  return 'not allowed';
end $$;
grant execute on function public.dare_respond(uuid, text, text) to authenticated;

create or replace function public.push_on_dare() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform push_send(array[new.to_user], display_name_of(new.from_user) || ' dared you', new.title, '/challenges/dare:' || new.id, 'dare-' || new.id);
  elsif new.status is distinct from old.status then
    if new.status = 'active' then perform push_send(array[new.from_user], display_name_of(new.to_user), 'accepted your dare: ' || new.title, '/challenges/dare:' || new.id, 'dare-' || new.id);
    elsif new.status = 'done' then perform push_send(array[new.from_user], display_name_of(new.to_user), 'did your dare: ' || new.title, '/challenges/dare:' || new.id, 'dare-' || new.id);
    elsif new.status = 'declined' then perform push_send(array[new.from_user], display_name_of(new.to_user), 'passed on your dare', '/challenges', 'dare-' || new.id);
    end if;
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists push_on_dare on public.dares;
create trigger push_on_dare after insert or update on public.dares for each row execute function public.push_on_dare();
