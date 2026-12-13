-- Whether the person picked their username themselves. Sign-up makes one
-- from the email; the app asks for a real one until this is true.
alter table public.profiles add column if not exists username_set boolean not null default false;
update public.profiles set username_set = true where id = 'bf817580-cc0f-4eee-ac3e-518024787587';

-- profiles has column-level UPDATE grants; the new and newer columns need theirs.
grant update (username_set, bio, visibility) on public.profiles to authenticated;
