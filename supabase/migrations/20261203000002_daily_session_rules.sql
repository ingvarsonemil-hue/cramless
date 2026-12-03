-- Daily session rules.
--
-- 1. A daily session only accepts answers to the questions picked for it
--    (study_sessions.question_ids).
-- 2. A daily session needs at least 10 answers before it can be completed.
-- 3. A completed daily session counts for the moment of its last answer, so a
--    session finished at 11:58 p.m. and saved the next morning still counts
--    for the night before. Answer times are set by the database (now()) when
--    the answer is saved, never by the client.
--
-- Diagnostics are unchanged: at least one answer, and a diagnostic saved
-- after login keeps the time it was taken (up to 30 days back).
-- Safe to run again.

create or replace function public.daily_min_answers()
returns int
language sql
immutable
as $$ select 10 $$;

create or replace function public.grade_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.questions%rowtype;
  s public.study_sessions%rowtype;
begin
  select * into q from public.questions where id = new.question_id;
  if not found then
    raise exception 'Unknown question %', new.question_id;
  end if;
  select * into s from public.study_sessions where id = new.session_id;
  if found and s.kind = 'daily' and not (new.question_id = any (s.question_ids)) then
    raise exception 'Question % is not part of this session', new.question_id
      using errcode = '23514';
  end if;
  -- Whatever the client sent, these come from the database.
  new.unit_id := q.unit_id;
  new.is_correct := (new.chosen_index = q.answer_index);
  new.answered_at := now();
  return new;
end;
$$;

create or replace function public.score_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  last_answer timestamptz;
begin
  if old.completed_at is not null then
    raise exception 'Session already completed';
  end if;
  if new.completed_at is null then
    return new;
  end if;

  select count(*), count(*) filter (where a.is_correct), max(a.answered_at)
    into new.num_questions, new.num_correct, last_answer
    from public.answers a
    where a.session_id = new.id
      and (new.kind <> 'daily' or a.question_id = any (new.question_ids));

  if new.kind = 'daily' then
    if new.num_questions < public.daily_min_answers() then
      raise exception 'A daily session needs at least % answers before it is completed', public.daily_min_answers()
        using errcode = '23514';
    end if;
    new.completed_at := last_answer;
  else
    if new.num_questions = 0 then
      raise exception 'A session needs at least one answer before it is completed'
        using errcode = '23514';
    end if;
    -- Diagnostics saved after login keep the time they were taken.
    new.completed_at := least(now(), greatest(new.completed_at, new.started_at));
  end if;
  return new;
end;
$$;

revoke execute on function public.grade_answer() from public, anon, authenticated;
revoke execute on function public.score_session() from public, anon, authenticated;
