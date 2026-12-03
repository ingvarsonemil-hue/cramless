-- The student's time zone, for streaks and "today".
--
-- Saved from the phone at signup (sign-up metadata "time_zone"). After that
-- it follows the phone, but changes at most once per 24 hours, through
-- set_my_time_zone(). Students can't write profiles directly.
-- Safe to run again.

alter table public.profiles
  add column if not exists time_zone text,
  add column if not exists time_zone_changed_at timestamptz;

create or replace function public.is_time_zone(tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select tz is not null and exists (select 1 from pg_catalog.pg_timezone_names where name = tz)
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz text := new.raw_user_meta_data ->> 'time_zone';
begin
  insert into public.profiles (user_id, age_13_confirmed_at, time_zone)
  values (
    new.id,
    case when (new.raw_user_meta_data ->> 'age_13_confirmed') = 'true' then now() end,
    case when public.is_time_zone(tz) then tz end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Sets the caller's time zone and returns the one now saved. The first value
-- is always taken. After that a change is taken only if the last change was
-- more than 24 hours ago; otherwise the saved zone stays and is returned.
create or replace function public.set_my_time_zone(tz text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles%rowtype;
begin
  if me is null then
    raise exception 'Log in first' using errcode = '42501';
  end if;
  if not public.is_time_zone(tz) then
    raise exception 'Unknown time zone %', tz using errcode = '22023';
  end if;

  insert into public.profiles (user_id) values (me) on conflict (user_id) do nothing;
  select * into p from public.profiles where user_id = me for update;

  if p.time_zone is null then
    update public.profiles set time_zone = tz where user_id = me;
    return tz;
  end if;
  if p.time_zone = tz then
    return tz;
  end if;
  if p.time_zone_changed_at is not null and p.time_zone_changed_at > now() - interval '24 hours' then
    return p.time_zone;
  end if;
  update public.profiles set time_zone = tz, time_zone_changed_at = now() where user_id = me;
  return tz;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_my_time_zone(text) from public, anon;
grant execute on function public.set_my_time_zone(text) to authenticated;
revoke execute on function public.is_time_zone(text) from public, anon;
grant execute on function public.is_time_zone(text) to authenticated;
