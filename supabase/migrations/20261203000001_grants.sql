-- Table grants for the browser roles.
--
-- New Supabase projects no longer grant anon and authenticated access to new
-- tables in public automatically, so without these the app gets
-- "permission denied". Row Level Security still decides which rows each
-- student sees; these grants only decide which tables and columns a role can
-- touch at all.
--
-- Nothing is granted on public.admins or public.weekly_actives: the admin
-- page reads them only through admin functions that check public.admins.
-- Safe to run again.

grant usage on schema public to anon, authenticated;

-- Content: readable by everyone, because the diagnostic runs without login.
grant select on public.units, public.stimuli, public.questions to anon, authenticated;

-- Student data: logged-in students only, filtered to their own rows by RLS.
grant select on public.profiles to authenticated;
grant select, insert on public.study_sessions to authenticated;
grant update (completed_at) on public.study_sessions to authenticated;
grant select, insert on public.answers to authenticated;

-- Answer ids come from this sequence. Logged-in students need it to insert
-- answers; anon gets no sequences.
grant usage, select on sequence public.answers_id_seq to authenticated;
