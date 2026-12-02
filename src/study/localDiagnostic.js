// A diagnostic taken before login is kept in this browser until the student
// logs in, then saved to their account and removed from here.
const KEY = 'cramless_diagnostic_v1'

export const readLocalDiagnostic = () => {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (value && Array.isArray(value.answers) && value.answers.length && value.completedAt) return value
  } catch {
    // Storage can be blocked in private windows and some in-app browsers.
  }
  return null
}

// result: { startedAt, completedAt, answers: [{ questionId, chosenIndex }] }
export const writeLocalDiagnostic = (result) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(result))
    return true
  } catch {
    return false
  }
}

export const clearLocalDiagnostic = () => {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}
