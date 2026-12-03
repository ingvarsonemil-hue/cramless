import { completeSession, recordAnswer, startSession } from './api.js'
import { clearLocalDiagnostic, readLocalDiagnostic } from './localDiagnostic.js'

let syncing = null

// result: { startedAt, completedAt, answers: [{ questionId, chosenIndex }] }
export const saveDiagnosticToAccount = async (result) => {
  const sessionId = await startSession('diagnostic', { startedAt: result.startedAt })
  for (const a of result.answers) await recordAnswer(sessionId, a.questionId, a.chosenIndex)
  await completeSession(sessionId, result.completedAt)
}

// After login, move a diagnostic taken in this browser into the account.
// Safe to call more than once: it only runs one upload at a time and clears
// the local copy when done.
export const syncLocalDiagnostic = () => {
  syncing ??= (async () => {
    const local = readLocalDiagnostic()
    if (!local) return false
    await saveDiagnosticToAccount(local)
    clearLocalDiagnostic()
    return true
  })().finally(() => {
    syncing = null
  })
  return syncing
}
