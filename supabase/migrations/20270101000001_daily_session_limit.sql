-- At most 20 new study sessions per account in any 24 hours, diagnostics
-- included. 20 daily sessions are 300 questions, about 5 hours of work and
-- more than twice the question bank, so a real student never gets there.
--
-- Sessions are counted by created_at, which the database sets. started_at
-- can't be used: a diagnostic taken before login may backdate it by 30 days.
-- Resuming or finishing a session is never blocked, only starting one.
-- Safe to run again.

-- No default in the same statement, and no backfill: sessions from before this
-- migration keep a null created_at and don't count.
alter table public.study_sessions add column if not exists created_at timestamptz;
alter table public.study_sessions alter column created_at set default now();

create index if not exists study_sessions_user_created_idx on public.study_sessions (user_id, created_at desc);

-- Keep in step with DAILY_SESSION_LIMIT in src/study/days.js.
create or replace function public.daily_session_limit()
returns int
language sql
immutable
set search_path = ''
as $$ select 20 $$;

create or replace function public.limit_daily_sessions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Whatever the client sent, this comes from the database.
  new.created_at := now();

  -- One new session at a time per account, so requests sent at the same
  -- moment can't all pass the count.
  perform pg_advisory_xact_lock(hashtextextended('study_session_limit:' || new.user_id::text, 0));

  if (
    select count(*) from public.study_sessions s
    where s.user_id = new.user_id and s.created_at > now() - interval '24 hours'
  ) >= public.daily_session_limit() then
    -- The app looks for exactly this message (src/study/errors.js).
    raise exception 'Daily session limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.daily_session_limit() from public, anon, authenticated;
revoke execute on function public.limit_daily_sessions() from public, anon, authenticated;

drop trigger if exists limit_daily_sessions on public.study_sessions;
create trigger limit_daily_sessions
  before insert on public.study_sessions
  for each row execute function public.limit_daily_sessions();
