-- Weekly report for the admin page: diagnostic starts, signups and weekly
-- actives per week, each split into "tiktok" and "other".
--
-- 1. diagnostic_starts: one row per diagnostic started, holding only when it
--    started and the source group ("tiktok" or "other"). No user id, no IP,
--    no device info. Diagnostics start before login, so the browser writes
--    here as anon through record_diagnostic_start(), never directly.
-- 2. admin_weekly_report(weeks): the per-week table, for admins only.
--
-- Source groups. A source is the ?src= value a student arrived with
-- (auth.users.raw_user_meta_data ->> 'source' for accounts, see
-- src/source.js). It is "tiktok" when it is "tiktok", starts with "tiktok"
-- (tiktok-v3), or is "tt" followed by a digit, - or _ (tt1, tt_2). Anything
-- else, including "direct" and a missing source (every account made before
-- Dec 5), is "other". src/study/report.js holds the same rule for the
-- browser and the tests; change both together.
--
-- Weeks are the same as admin_weekly_actives: Monday 00:00 to Sunday 23:59
-- in America/New_York (public.et_week_start). Weekly actives are the same
-- too: students who completed a daily session that week.
--
-- Security
-- * diagnostic_starts has RLS on and no policies, and no role is granted
--   anything on it. Only the two functions below touch it.
-- * The only new grants are execute on record_diagnostic_start (anon and
--   authenticated, since logged-in students can retake the diagnostic) and
--   on admin_weekly_report (authenticated; it refuses non-admins).
-- * record_diagnostic_start ignores calls past a global hourly cap, so a
--   script calling it in a loop cannot grow the table without limit. It
--   stores nothing about the caller, so there is no per-person limit.
--
-- Safe to run again.

-- ---------------------------------------------------------------------------
-- Source groups
-- ---------------------------------------------------------------------------

create or replace function public.source_group(src text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when lower(coalesce(src, '')) ~ '^(tiktok|tt[0-9_-])' then 'tiktok'
    else 'other'
  end
$$;

-- ---------------------------------------------------------------------------
-- Diagnostic starts
-- ---------------------------------------------------------------------------

create table if not exists public.diagnostic_starts (
  started_at timestamptz not null default now(),
  source text not null check (source in ('tiktok', 'other'))
);

create index if not exists diagnostic_starts_started_idx on public.diagnostic_starts (started_at);

alter table public.diagnostic_starts enable row level security;
revoke all on public.diagnostic_starts from public, anon, authenticated;

-- Records one diagnostic start. The time comes from the database; the
-- browser sends only 'tiktok' or 'other', and anything else is refused.
-- Past 2,000 starts in the last hour (all students together) further calls
-- are ignored without an error.
create or replace function public.record_diagnostic_start(src text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  hourly_cap constant int := 2000;
begin
  if src is null or src not in ('tiktok', 'other') then
    raise exception 'Unknown source' using errcode = '22023';
  end if;
  if (
    select count(*) from public.diagnostic_starts d
    where d.started_at > now() - interval '1 hour'
  ) >= hourly_cap then
    return;
  end if;
  insert into public.diagnostic_starts (source) values (src);
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: weekly report
-- ---------------------------------------------------------------------------

-- One row per week, newest first, the current week included. Weeks with
-- nothing in them are zeros, like admin_weekly_actives.
--   diagnostic_starts_*  diagnostics started that week
--   signups_*            accounts created that week whose email has been
--                        confirmed (asking for a login code creates an
--                        unconfirmed account; it counts once the code or
--                        link is used). Deleted accounts are not counted.
--   active_*             students who completed a daily session that week,
--                        grouped by their account's source
--   active_total         active_tiktok + active_other, the same number as
--                        admin_weekly_actives.active_students
create or replace function public.admin_weekly_report(weeks int default 12)
returns table (
  week_start date,
  diagnostic_starts_tiktok int,
  diagnostic_starts_other int,
  signups_tiktok int,
  signups_other int,
  active_tiktok int,
  active_other int,
  active_total int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  this_week date := public.et_week_start(now());
  first_week date := this_week - 7 * (greatest(1, least(weeks, 104)) - 1);
  since timestamptz := first_week::timestamp at time zone 'America/New_York';
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return query
    with wk as (
      select g.week::date as wk_start
      from generate_series(first_week, this_week, interval '7 days') as g(week)
    ),
    starts as (
      select
        public.et_week_start(d.started_at) as wk_start,
        count(*) filter (where d.source = 'tiktok')::int as tiktok,
        count(*) filter (where d.source = 'other')::int as other
      from public.diagnostic_starts d
      where d.started_at >= since
      group by 1
    ),
    signups as (
      select
        public.et_week_start(u.created_at) as wk_start,
        count(*) filter (where public.source_group(u.raw_user_meta_data ->> 'source') = 'tiktok')::int as tiktok,
        count(*) filter (where public.source_group(u.raw_user_meta_data ->> 'source') = 'other')::int as other
      from auth.users u
      where u.created_at >= since and u.email_confirmed_at is not null
      group by 1
    ),
    active_students as (
      select distinct
        public.et_week_start(s.completed_at) as wk_start,
        s.user_id,
        public.source_group(u.raw_user_meta_data ->> 'source') as grp
      from public.study_sessions s
      left join auth.users u on u.id = s.user_id
      where s.kind = 'daily' and s.completed_at is not null and s.completed_at >= since
    ),
    actives as (
      select
        a.wk_start,
        count(*) filter (where a.grp = 'tiktok')::int as tiktok,
        count(*) filter (where a.grp = 'other')::int as other
      from active_students a
      group by 1
    )
    select
      wk.wk_start,
      coalesce(st.tiktok, 0),
      coalesce(st.other, 0),
      coalesce(su.tiktok, 0),
      coalesce(su.other, 0),
      coalesce(ac.tiktok, 0),
      coalesce(ac.other, 0),
      coalesce(ac.tiktok + ac.other, 0)
    from wk
    left join starts st on st.wk_start = wk.wk_start
    left join signups su on su.wk_start = wk.wk_start
    left join actives ac on ac.wk_start = wk.wk_start
    order by wk.wk_start desc;
end;
$$;

-- New functions are executable by everyone unless revoked.
revoke execute on function public.source_group(text) from public, anon, authenticated;
revoke execute on function public.record_diagnostic_start(text) from public;
grant execute on function public.record_diagnostic_start(text) to anon, authenticated;
revoke execute on function public.admin_weekly_report(int) from public, anon;
grant execute on function public.admin_weekly_report(int) to authenticated;
