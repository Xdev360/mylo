-- Letters: something Mylo writes to one person. It waits in Notifications and
-- can be opened again any time. The first one thanks the testers for launch.
create table if not exists public.letters (
  slug text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'tester',
  no int, of_total int, notes int not null default 0,
  sent_at timestamptz not null default now(),
  opened_at timestamptz,
  primary key (slug, user_id)
);
alter table public.letters enable row level security;
revoke all on public.letters from anon, authenticated;

create or replace function public.my_letters()
returns table (slug text, role text, no int, of_total int, notes int, sent_at timestamptz, opened_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.slug, l.role, l.no, l.of_total, l.notes, l.sent_at, l.opened_at from letters l where l.user_id = auth.uid() order by l.sent_at desc
$$;
create or replace function public.open_letter(p_slug text) returns void
language sql security definer set search_path = public as $$
  update letters set opened_at = coalesce(opened_at, now()) where slug = p_slug and user_id = auth.uid()
$$;

-- Sends the thank you letter once to everyone with a tester or founder badge.
-- Running it again only reaches people who have not had it.
create or replace function public.send_thank_you() returns int
language plpgsql security definer set search_path = public as $$
declare x record; n int := 0;
begin
  for x in
    with t as (
      select p.id, p.badge, row_number() over (partition by p.badge order by u.created_at) as no, count(*) over (partition by p.badge) as of_total,
             (select count(*) from mylo_bugs b where b.reporter = p.id) as notes
        from profiles p join auth.users u on u.id = p.id
       where p.badge in ('tester', 'founder') and p.disabled_at is null)
    insert into letters (slug, user_id, role, no, of_total, notes)
      select 'thank-you', id, badge, case when badge = 'tester' then no end, case when badge = 'tester' then of_total end, notes from t
    on conflict (slug, user_id) do nothing returning user_id
  loop
    n := n + 1;
    perform push_send(array[x.user_id], split_part(display_name_of(x.user_id), ' ', 1) || ', we wrote you a letter', 'Tap to open it.', '/letter', 'letter-thank-you');
  end loop;
  return n;
end $$;
revoke all on function public.send_thank_you() from public, anon, authenticated;
revoke all on function public.my_letters(), public.open_letter(text) from public, anon;
grant execute on function public.my_letters(), public.open_letter(text) to authenticated;
