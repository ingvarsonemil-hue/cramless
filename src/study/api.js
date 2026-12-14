import { supabase } from '../lib/supabase.js'
import { signupSource } from '../source.js'
import { isValidTimeZone, phoneTimeZone, sessionsToComplete } from './days.js'
import { sourceGroup } from './report.js'

const check = ({ data, error }) => {
  if (error) throw error
  return data
}

let contentPromise = null

// Units, sources and questions. Public, so this works before login.
export const loadContent = () => {
  contentPromise ??= Promise.all([
    supabase.from('units').select('id, title, period, exam_weight').order('id'),
    supabase.from('stimuli').select('id, unit_id, intro, body, citation'),
    supabase
      .from('questions')
      .select('id, unit_id, stimulus_id, position, prompt, choices, answer_index, explanation, in_diagnostic'),
  ])
    .then(([u, s, q]) => {
      const units = check(u).map((row) => ({ ...row, examWeight: row.exam_weight }))
      const stimuli = new Map(check(s).map((row) => [row.id, row]))
      const questions = check(q).map((row) => ({ ...row, stimulus: stimuli.get(row.stimulus_id) }))
      if (!units.length || !questions.length) throw new Error('No questions found. Has supabase/seed.sql been run?')
      return { units, questions, byId: new Map(questions.map((row) => [row.id, row])) }
    })
    .catch((error) => {
      contentPromise = null
      throw error
    })
  return contentPromise
}

// Every answer the student has given, newest first. RLS limits this to the
// logged-in student's own rows.
export const loadMyHistory = async () =>
  check(
    await supabase
      .from('answers')
      .select('session_id, question_id, unit_id, chosen_index, is_correct, answered_at')
      .order('answered_at', { ascending: false })
      .limit(5000),
  )

// Completed sessions (for streaks and stats), newest first.
export const loadMySessions = async () =>
  check(
    await supabase
      .from('study_sessions')
      .select('id, kind, started_at, completed_at, num_questions, num_correct')
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(1000),
  )

// A daily session started today (in the student's time zone) and not finished.
export const loadOpenSession = async (sinceIso) =>
  check(
    await supabase
      .from('study_sessions')
      .select('id, started_at, question_ids')
      .eq('kind', 'daily')
      .is('completed_at', null)
      .gte('started_at', sinceIso)
      .order('started_at', { ascending: false })
      .limit(1),
  )[0] ?? null

export const startSession = async (kind, { startedAt, questionIds } = {}) =>
  check(
    await supabase
      .from('study_sessions')
      .insert({
        kind,
        ...(startedAt ? { started_at: startedAt } : {}),
        ...(questionIds ? { question_ids: questionIds } : {}),
      })
      .select('id')
      .single(),
  ).id

// The database grades the answer and returns whether it was right.
export const recordAnswer = async (sessionId, questionId, chosenIndex) => {
  const { data, error } = await supabase
    .from('answers')
    .insert({ session_id: sessionId, question_id: questionId, chosen_index: chosenIndex })
    .select('is_correct')
    .single()
  // Answering the same question twice in a session (e.g. a retry after a
  // dropped connection) is fine: the first answer stands.
  if (error?.code === '23505') return null
  if (error) throw error
  return data.is_correct
}

export const completeSession = async (sessionId, completedAt = new Date().toISOString()) =>
  check(
    await supabase
      .from('study_sessions')
      .update({ completed_at: completedAt })
      .eq('id', sessionId)
      .select('num_questions, num_correct, completed_at')
      .single(),
  )

// Completes open daily sessions that already count: every question
// answered, or 10+ answers on an earlier day. Covers a final save that failed
// (closed tab, lost connection), so the day isn't lost. The database checks
// the rules again and sets the time from the last answer.
// history: the student's answers (loadMyHistory). Never throws.
export const completeFinishedSessions = async (history, tz) => {
  try {
    const open = check(
      await supabase
        .from('study_sessions')
        .select('id, kind, question_ids')
        .eq('kind', 'daily')
        .is('completed_at', null)
        .order('started_at', { ascending: false })
        .limit(30),
    )
    const ids = sessionsToComplete(open, history, new Date(), tz)
    const done = await Promise.allSettled(ids.map((id) => completeSession(id)))
    return done.filter((r) => r.status === 'fulfilled').length
  } catch {
    return 0
  }
}

// The time zone used for the student's days. Saved on their profile at
// signup; follows the phone after that, at most one change per 24 hours (the
// database decides). Falls back to the phone's zone. Never throws.
export const resolveTimeZone = async () => {
  const phone = phoneTimeZone()
  try {
    const { data } = await supabase.from('profiles').select('time_zone').maybeSingle()
    const saved = data?.time_zone
    if (saved === phone) return phone
    const { data: now, error } = await supabase.rpc('set_my_time_zone', { tz: phone })
    if (!error && isValidTimeZone(now)) return now
    return isValidTimeZone(saved) ? saved : phone
  } catch {
    return phone
  }
}

// Admin only. The database refuses these for anyone not in public.admins.
export const loadAdmin = async () => {
  const [summary, weeks] = await Promise.all([
    supabase.rpc('admin_summary'),
    supabase.rpc('admin_weekly_report', { weeks: 12 }),
  ])
  return { summary: check(summary)[0], weeks: check(weeks) }
}

// Counts one diagnostic start for the admin report: only "tiktok" or "other",
// and the database adds the time. Nothing about the student is sent. Never
// throws and is never awaited: if it fails, the diagnostic carries on and
// the student sees nothing.
export const recordDiagnosticStart = () => {
  try {
    if (!supabase) return
    supabase
      .rpc('record_diagnostic_start', { src: sourceGroup(signupSource()) })
      .then(
        () => {},
        () => {},
      )
  } catch {
    // Not counted.
  }
}

// Deletes the logged-in student's account through the Netlify function,
// which checks their login token and deletes only that user.
export const deleteMyAccount = async () => {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Log in again, then delete.')
  const res = await fetch('/.netlify/functions/delete-account', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new Error(body.error ?? 'We could not delete your account. Try again in a minute.')
    error.status = res.status
    throw error
  }
  // The user no longer exists, so only clear the login on this phone.
  await supabase.auth.signOut({ scope: 'local' })
}
