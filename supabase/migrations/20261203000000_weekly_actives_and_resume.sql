-- Cramless v1, part 2
--
-- 1. Weekly actives now count only students who COMPLETED A DAILY SESSION.
--    Weeks run Monday 00:00 to Sunday 23:59 in America/New_York.
--    Students who only finished the diagnostic are a separate context
--    number and are never part of "active".
-- 2. "Weeks in a row at 300+" for the admin page.
-- 3. Daily sessions remember which questions were picked, so a student who
--    quits halfway can pick up where they left off.
--
-- Safe to run on a database that already has the first migration.

-- ---------------------------------------------------------------------------
-- Resume: the questions picked for a session
-- ---------------------------------------------------------------------------

alter table public.study_sessions
  add column if not exists question_ids text[] not null default '{}'
  check (cardinality(question_ids) <= 30);

-- Students set question_ids when they start a session (insert) and can never
-- change it afterwards: their only update right stays completed_at.

-- ---------------------------------------------------------------------------
-- Weekly actives
-- ---------------------------------------------------------------------------

-- The functions below are replaced, so drop the old ones first.
drop function if exists public.admin_weekly_actives(int);
drop function if exists public.admin_active_last_7_days();
drop view if exists public.weekly_actives;

-- The goal the admin page measures against.
create or replace function public.weekly_active_goal()
returns int
language sql
immutable
as $$ select 300 $$;

-- The Monday (America/New_York) of the week a moment falls in.
create or replace function public.et_week_start(ts timestamptz)
returns date
language sql
stable
set search_path = ''
as $$ select date_trunc('week', ts at time zone 'America/New_York')::date $$;

-- One row per week that had any completed session. Query this in the
-- Supabase SQL editor; it is not readable from the browser.
--   active_students      completed at least one DAILY session that week
--   completed_sessions   completed daily sessions that week
--   diagnostic_only      completed the diagnostic that week but no daily
--                        session that week (context only, never in active)
create view public.weekly_actives
with (security_invoker = true)
as
with per_student as (
  select
    public.et_week_start(completed_at) as week_start,
    user_id,
    count(*) filter (where kind = 'daily') as dailies,
    count(*) filter (where kind = 'diagnostic') as diagnostics
  from public.study_sessions
  where completed_at is not null
  group by 1, 2
)
select
  week_start,
  count(*) filter (where dailies > 0)::int as active_students,
  coalesce(sum(dailies), 0)::int as completed_sessions,
  count(*) filter (where dailies = 0 and diagnostics > 0)::int as diagnostic_only
from per_student
group by week_start
order by week_start desc;

revoke all on public.weekly_actives from anon, authenticated;

-- Admin access: only addresses in public.admins, and only once the address
-- has been confirmed (logging in with the email code confirms it). Add your
-- address in the Supabase SQL editor:
--   insert into public.admins (email) values ('you@example.com');
-- (is_admin() is unchanged from the first migration.)

-- Weekly rows for the admin page, newest first. Weeks with no activity are
-- included as zeros so gaps are visible and "weeks in a row" is honest.
create or replace function public.admin_weekly_actives(weeks int default 12)
returns table (
  week_start date,
  active_students int,
  completed_sessions int,
  diagnostic_only int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  this_week date := public.et_week_start(now());
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return query
    select
      g.week::date,
      coalesce(w.active_students, 0),
      coalesce(w.completed_sessions, 0),
      coalesce(w.diagnostic_only, 0)
    from generate_series(
      this_week - 7 * (greatest(1, least(weeks, 104)) - 1),
      this_week,
      interval '7 days'
    ) as g(week)
    left join public.weekly_actives w on w.week_start = g.week::date
    order by g.week desc;
end;
$$;

-- Headline numbers for the admin page, in one call.
--   last_7_days            students with a completed daily session in the
--                          last 7 x 24 hours
--   this_week              same, for the current ET week so far
--   weeks_in_a_row_at_goal finished weeks in a row, counting back from last
--                          week, with at least weekly_active_goal() active.
--                          The current week adds one only once it has
--                          already reached the goal.
create or replace function public.admin_summary()
returns table (
  goal int,
  last_7_days int,
  this_week int,
  weeks_in_a_row_at_goal int,
  this_week_start date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g int := public.weekly_active_goal();
  this_week_start date := public.et_week_start(now());
  current_count int;
  streak int := 0;
  wk date := this_week_start - 7;
  first_week date;
  n int;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select coalesce(w.active_students, 0) into current_count
    from (select 1) one
    left join public.weekly_actives w on w.week_start = this_week_start;

  select min(w.week_start) into first_week from public.weekly_actives w;

  -- Count finished weeks backwards until one is under the goal.
  while first_week is not null and wk >= first_week loop
    select coalesce(max(w.active_students), 0) into n
      from public.weekly_actives w where w.week_start = wk;
    exit when n < g;
    streak := streak + 1;
    wk := wk - 7;
  end loop;

  if current_count >= g then
    streak := streak + 1;
  end if;

  return query select
    g,
    (select count(distinct s.user_id)::int from public.study_sessions s
      where s.kind = 'daily' and s.completed_at >= now() - interval '7 days'),
    current_count,
    streak,
    this_week_start;
end;
$$;

revoke execute on function public.admin_weekly_actives(int) from public, anon;
grant execute on function public.admin_weekly_actives(int) to authenticated;
revoke execute on function public.admin_summary() from public, anon;
grant execute on function public.admin_summary() to authenticated;
