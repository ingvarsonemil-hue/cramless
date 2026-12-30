// Small notes kept in this browser. Storage can be blocked in private
// windows and some in-app browsers, so every read and write is guarded and
// the app keeps working without it.
//
// * A finished diagnostic taken before login stays here until the student
//   logs in, then is saved to their account and removed.
// * A diagnostic in progress, so a student can pick up where they left off.
// * The session timer, so a resumed session keeps its time on this phone.
// * Which units already showed the "you've seen every question" note.
// * That "Where did you hear about Cramless?" was asked (never the answer).
import { forgetSource } from '../source.js'

const RESULT = 'cramless_diagnostic_v1'
const PROGRESS = 'cramless_diagnostic_progress_v1'
const TIMER = 'cramless_session_timer_v1'
const SEEN_ALL = 'cramless_seen_all_units_v1'
const HEARD_ABOUT_ASKED = 'cramless_heard_about_asked_v1'

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

const remove = (key) => {
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing to clear.
  }
}

// result: { startedAt, completedAt, answers: [{ questionId, chosenIndex }] }
export const readLocalDiagnostic = () => {
  const value = read(RESULT)
  return value && Array.isArray(value.answers) && value.answers.length && value.completedAt ? value : null
}
export const writeLocalDiagnostic = (result) => write(RESULT, result)
export const clearLocalDiagnostic = () => remove(RESULT)

// progress: { startedAt, answers: [{ questionId, chosenIndex }] }
export const readDiagnosticProgress = () => {
  const value = read(PROGRESS)
  return value && Array.isArray(value.answers) && value.answers.length ? value : null
}
export const writeDiagnosticProgress = (progress) => write(PROGRESS, progress)
export const clearDiagnosticProgress = () => remove(PROGRESS)

export const readTimer = (sessionId) => {
  const value = read(TIMER)
  return value?.sessionId === sessionId ? Number(value.seconds) || 0 : 0
}
export const writeTimer = (sessionId, seconds) => write(TIMER, { sessionId, seconds })

export const hasSeenAllNote = (unitId) => (read(SEEN_ALL) ?? []).includes(unitId)
export const markSeenAllNote = (unitId) => write(SEEN_ALL, [...new Set([...(read(SEEN_ALL) ?? []), unitId])])

export const wasHeardAboutAsked = () => read(HEARD_ABOUT_ASKED) === true
export const markHeardAboutAsked = () => write(HEARD_ABOUT_ASKED, true)

// After an account is deleted, nothing of it should stay on this phone.
// HEARD_ABOUT_ASKED stays: it is about the device, not the account, and it
// keeps the question to once per device.
export const clearAllLocal = () => {
  for (const key of [RESULT, PROGRESS, TIMER, SEEN_ALL]) remove(key)
  forgetSource()
}
