-- Cramless v1 study loop: content, sessions, answers, weekly actives.
--
-- Security model
-- * Every table has Row Level Security on.
-- * Content (units, stimuli, questions) is readable by everyone, including
--   logged-out visitors, because the free diagnostic runs without login.
--   It holds no student data.
-- * Student tables (profiles, study_sessions, answers) are readable and
--   writable only by the student who owns the row.
-- * admins has RLS on and no policies, so no client can read or change it.
--   Add admins in the Supabase SQL editor (see README).
-- * Weekly actives are exposed to the browser only through
--   admin functions that check the caller is in admins (see the
--   20261203000000 migration).
--
-- Safe to run again: tables and indexes use "if not exists", policies and
-- triggers are dropped and re-created. Trigger functions that later
-- migrations replace (handle_new_user, grade_answer, score_session) are only
-- created here when missing, so running this file again never undoes those
-- later fixes. To rebuild everything, run every migration in order.

-- ---------------------------------------------------------------------------
-- Content
-- ---------------------------------------------------------------------------

create table if not exists public.units (
  id smallint primary key check (id between 1 and 9),
  title text not null,
  period text not null,
  exam_weight text not null
);

create table if not exists public.stimuli (
  id text primary key,
  unit_id smallint not null references public.units (id),
  intro text,
  body text not null,
  citation text not null
);

create table if not exists public.questions (
  id text primary key,
  unit_id smallint not null references public.units (id),
  stimulus_id text not null references public.stimuli (id),
  position smallint not null,
  prompt text not null,
  choices text[] not null check (array_length(choices, 1) = 4),
  answer_index smallint not null check (answer_index between 0 and 3),
  explanation text not null,
  in_diagnostic boolean not null default false
);

create index if not exists questions_unit_idx on public.questions (unit_id);

alter table public.units enable row level security;
alter table public.stimuli enable row level security;
alter table public.questions enable row level security;

drop policy if exists "Content is public" on public.units;
create policy "Content is public" on public.units for select to anon, authenticated using (true);
drop policy if exists "Content is public" on public.stimuli;
create policy "Content is public" on public.stimuli for select to anon, authenticated using (true);
drop policy if exists "Content is public" on public.questions;
create policy "Content is public" on public.questions for select to anon, authenticated using (true);

revoke insert, update, delete, truncate on public.units, public.stimuli, public.questions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Students
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  age_13_confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Students read their own profile" on public.profiles;
create policy "Students read their own profile" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

-- Profiles are created by the trigger below, never by the client.
revoke all on public.profiles from anon;
revoke insert, update, delete, truncate on public.profiles from authenticated;

-- The login form sends age_13_confirmed in the sign-up metadata.
-- Created only when missing: a later migration replaces this function.
do $guard$
begin
  if to_regprocedure('public.handle_new_user()') is null then
    execute $create$
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, age_13_confirmed_at)
  values (
    new.id,
    case when (new.raw_user_meta_data ->> 'age_13_confirmed') = 'true' then now() end
  );
  return new;
end;
$$
    $create$;
  end if;
end
$guard$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('diagnostic', 'daily')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  num_questions smallint not null default 0,
  num_correct smallint not null default 0
);

create index if not exists study_sessions_user_idx on public.study_sessions (user_id, started_at desc);
create index if not exists study_sessions_completed_idx on public.study_sessions (completed_at) where completed_at is not null;

create table if not exists public.answers (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.study_sessions (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id text not null references public.questions (id),
  unit_id smallint not null references public.units (id),
  chosen_index smallint not null check (chosen_index between 0 and 3),
  is_correct boolean not null default false,
  answered_at timestamptz not null default now(),
  unique (session_id, question_id)
);

create index if not exists answers_user_idx on public.answers (user_id, answered_at desc);

alter table public.study_sessions enable row level security;
alter table public.answers enable row level security;

drop policy if exists "Students read their own sessions" on public.study_sessions;
create policy "Students read their own sessions" on public.study_sessions
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Students start their own sessions" on public.study_sessions;
create policy "Students start their own sessions" on public.study_sessions
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Students finish their own sessions" on public.study_sessions;
create policy "Students finish their own sessions" on public.study_sessions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Students read their own answers" on public.answers;
create policy "Students read their own answers" on public.answers
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Students answer in their own sessions" on public.answers;
create policy "Students answer in their own sessions" on public.answers
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.study_sessions s
      where s.id = session_id and s.user_id = (select auth.uid()) and s.completed_at is null
    )
  );

-- Students may only fill in completed_at; the rest is set by triggers.
revoke update, delete, truncate on public.study_sessions from anon, authenticated;
grant update (completed_at) on public.study_sessions to authenticated;
revoke update, delete, truncate on public.answers from anon, authenticated;
revoke all on public.study_sessions, public.answers from anon;

-- Grading happens in the database, so a client cannot mark its own answer
-- correct or file it under another unit.
-- Created only when missing: a later migration replaces this function.
do $guard$
begin
  if to_regprocedure('public.grade_answer()') is null then
    execute $create$
create function public.grade_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.questions%rowtype;
begin
  select * into q from public.questions where id = new.question_id;
  if not found then
    raise exception 'Unknown question %', new.question_id;
  end if;
  new.unit_id := q.unit_id;
  new.is_correct := (new.chosen_index = q.answer_index);
  new.answered_at := now();
  return new;
end;
$$
    $create$;
  end if;
end
$guard$;

drop trigger if exists grade_answer on public.answers;
create trigger grade_answer
  before insert on public.answers
  for each row execute function public.grade_answer();

-- When a session is completed, its score is counted from its answers.
-- A session can be completed once, and only once it has at least one answer.
-- Created only when missing: a later migration replaces this function.
do $guard$
begin
  if to_regprocedure('public.score_session()') is null then
    execute $create$
create function public.score_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.completed_at is not null then
    raise exception 'Session already completed';
  end if;
  if new.completed_at is null then
    return new;
  end if;
  select count(*), count(*) filter (where is_correct)
    into new.num_questions, new.num_correct
    from public.answers where session_id = new.id;
  if new.num_questions = 0 then
    raise exception 'A session needs at least one answer before it is completed';
  end if;
  -- Diagnostics saved after login keep the time they were taken.
  new.completed_at := least(now(), greatest(new.completed_at, new.started_at));
  return new;
end;
$$
    $create$;
  end if;
end
$guard$;

drop trigger if exists score_session on public.study_sessions;
create trigger score_session
  before update on public.study_sessions
  for each row execute function public.score_session();

-- Clients may backdate started_at only for a diagnostic taken before login,
-- and only by up to 30 days.
create or replace function public.check_session_start()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind = 'daily' or new.started_at > now() or new.started_at < now() - interval '30 days' then
    new.started_at := now();
  end if;
  new.completed_at := null;
  new.num_questions := 0;
  new.num_correct := 0;
  return new;
end;
$$;

drop trigger if exists check_session_start on public.study_sessions;
create trigger check_session_start
  before insert on public.study_sessions
  for each row execute function public.check_session_start();

-- Per-unit progress for the logged-in student. security_invoker makes the
-- view run with the caller's rights, so RLS on answers still applies.
create or replace view public.my_unit_progress
with (security_invoker = true)
as
select
  u.id as unit_id,
  count(a.id)::int as attempted,
  count(a.id) filter (where a.is_correct)::int as correct,
  max(a.answered_at) as last_answered_at
from public.units u
left join public.answers a on a.unit_id = u.id and a.user_id = auth.uid()
group by u.id;

revoke all on public.my_unit_progress from anon;
grant select on public.my_unit_progress to authenticated;

-- ---------------------------------------------------------------------------
-- Admin: weekly active students
-- ---------------------------------------------------------------------------

create table if not exists public.admins (
  email text primary key check (email = lower(email))
);

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- The weekly_actives view and admin functions are in the 20261203000000
-- migration, which replaced the first versions.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.admins a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Trigger functions are not meant to be called directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.grade_answer() from public, anon, authenticated;
revoke execute on function public.score_session() from public, anon, authenticated;
revoke execute on function public.check_session_start() from public, anon, authenticated;
