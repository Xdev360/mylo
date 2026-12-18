-- Copy each person's username (and display name) onto their sign-in account,
-- so Supabase's own emails (sign-in code, password code, confirm and change
-- email) can show that person's Mylo: the templates read {{ .Data.username }}.
-- Only these two keys are touched; everything else in the account stays.

create or replace function public.sync_username_to_auth()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update auth.users u
     set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb)
       || jsonb_strip_nulls(jsonb_build_object('username', nullif(trim(new.username), ''), 'display_name', nullif(trim(new.display_name), '')))
   where u.id = new.id
     and (u.raw_user_meta_data->>'username' is distinct from nullif(trim(new.username), '')
       or u.raw_user_meta_data->>'display_name' is distinct from nullif(trim(new.display_name), ''));
  return new;
end;
$$;

revoke all on function public.sync_username_to_auth() from public, anon, authenticated;

drop trigger if exists profiles_sync_username_to_auth on public.profiles;
create trigger profiles_sync_username_to_auth
  after insert or update of username, display_name on public.profiles
  for each row execute function public.sync_username_to_auth();

-- Everyone who already has a username.
update auth.users u
   set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb)
     || jsonb_strip_nulls(jsonb_build_object('username', nullif(trim(p.username), ''), 'display_name', nullif(trim(p.display_name), '')))
  from public.profiles p
 where p.id = u.id
   and nullif(trim(p.username), '') is not null;

select count(*) as people_with_username_on_account
  from auth.users where raw_user_meta_data ? 'username';
