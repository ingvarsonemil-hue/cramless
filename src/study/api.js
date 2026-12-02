import { supabase } from '../lib/supabase.js'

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
      return { units, questions }
    })
    .catch((error) => {
      contentPromise = null
      throw error
    })
  return contentPromise
}

// Every answer the student has given, for progress and question picking.
export const loadMyHistory = async () =>
  check(
    await supabase
      .from('answers')
      .select('question_id, unit_id, is_correct, answered_at')
      .order('answered_at', { ascending: false })
      .limit(5000),
  )

export const loadMySessions = async () =>
  check(
    await supabase
      .from('study_sessions')
      .select('id, kind, started_at, completed_at, num_questions, num_correct')
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(60),
  )

export const startSession = async (kind, startedAt) =>
  check(
    await supabase
      .from('study_sessions')
      .insert({ kind, ...(startedAt ? { started_at: startedAt } : {}) })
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
      .select('num_questions, num_correct')
      .single(),
  )

export const adminWeeklyActives = async () => {
  const [weeks, last7] = await Promise.all([
    supabase.rpc('admin_weekly_actives', { weeks: 26 }),
    supabase.rpc('admin_active_last_7_days'),
  ])
  return { weeks: check(weeks), last7: check(last7) }
}
