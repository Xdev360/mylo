-- Chance picks stay sealed until both players have locked in (13 Dec 2026).
create table if not exists public.chance_picks (
  game_id text not null,
  round int not null check (round between 0 and 20),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  pick text not null check (pick in ('rock', 'paper', 'scissors')),
  created_at timestamptz not null default now(),
  primary key (game_id, round, user_id)
);
alter table public.chance_picks enable row level security;
drop policy if exists chance_own_read on public.chance_picks;
drop policy if exists chance_own_write on public.chance_picks;
create policy chance_own_read on public.chance_picks for select using (user_id = auth.uid());
create policy chance_own_write on public.chance_picks for insert with check (user_id = auth.uid());
grant select, insert on public.chance_picks to authenticated;

-- Both picks of a round, only once both exist, and only to one of the two players.
create or replace function public.chance_reveal(p_game text, p_round int)
returns table (user_id uuid, pick text)
language sql stable security definer set search_path = public as $$
  select c.user_id, c.pick from chance_picks c
   where c.game_id = p_game and c.round = p_round
     and (select count(*) from chance_picks x where x.game_id = p_game and x.round = p_round) = 2
     and exists (select 1 from chance_picks y where y.game_id = p_game and y.round = p_round and y.user_id = auth.uid());
$$;
grant execute on function public.chance_reveal(text, int) to authenticated;
