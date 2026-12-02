import { useEffect, useState } from 'react'
import { loadContent } from './api.js'
import { writeLocalDiagnostic } from './localDiagnostic.js'
import { diagnosticQuestions, weakUnitsFromDiagnostic } from './plan.js'
import Quiz from './Quiz.jsx'
import { saveDiagnosticToAccount } from './sync.js'
import { ErrorNote, H1, H2, Link, Loading, PRIMARY, SECONDARY } from './ui.jsx'

function Results({ units, results, saveState, signedIn, onRetake }) {
  const answers = results.map((r) => ({ unit_id: r.question.unit_id, is_correct: r.isCorrect }))
  const weak = weakUnitsFromDiagnostic(units, answers)
  const correct = results.filter((r) => r.isCorrect).length

  return (
    <div>
      <p className="font-semibold text-muted">Diagnostic done</p>
      <h1 className={`${H1} mt-1`}>
        You got {correct} of {results.length}.
      </h1>

      <section className="mt-6">
        <h2 className={H2}>{weak.length ? 'Your weakest units' : 'No misses'}</h2>
        {weak.length ? (
          <>
            <p className="mt-1 text-muted">Units where you missed a question, the ones worth most on the exam first.</p>
            <ol className="mt-3 grid gap-2">
              {weak.slice(0, 3).map((s, i) => (
                <li key={s.unitId} className="flex items-center gap-3 rounded-xl border-[1.5px] border-ink/20 bg-white p-3">
                  <span className="font-display text-2xl font-black text-alarm">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">
                      Unit {s.unitId}: {s.unit.period}
                    </span>
                    <span className="block text-sm text-muted">
                      {s.correct} of {s.attempted} right · {s.unit.examWeight} of the exam
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            {weak.length > 3 && (
              <p className="mt-2 text-sm text-muted">
                Also missed: {weak.slice(3).map((s) => `Unit ${s.unitId}`).join(', ')}.
              </p>
            )}
          </>
        ) : (
          <p className="mt-1">You got every question right. Daily sessions will still cover all 9 units.</p>
        )}
      </section>

      <section className="mt-8 rounded-xl bg-ink p-5 text-white on-ink">
        {signedIn ? (
          <>
            <h2 className={H2}>{saveState === 'saved' ? 'Saved to your account' : 'Saving to your account…'}</h2>
            {saveState === 'error' && <p className="mt-2">We could not save it. Your daily session will still work.</p>}
            <Link to="/study" className={`${PRIMARY} mt-4`}>
              Start today’s 15 minutes
            </Link>
          </>
        ) : (
          <>
            <h2 className={H2}>Save this and get a daily plan</h2>
            <p className="mt-2">
              Log in with your email to keep these results. Each day you get a 15-minute session aimed at your weakest units.
            </p>
            {saveState === 'local-failed' && (
              <p className="mt-2 text-sm">
                This browser would not let us keep your results until you log in, so you may need to retake the diagnostic.
              </p>
            )}
            <Link to="/login" className={`${PRIMARY} mt-4`}>
              Save my results
            </Link>
          </>
        )}
      </section>

      <button type="button" onClick={onRetake} className={`${SECONDARY} mt-3`}>
        Retake the diagnostic
      </button>
    </div>
  )
}

export default function Diagnostic({ session }) {
  const [content, setContent] = useState(null)
  const [error, setError] = useState(null)
  const [stage, setStage] = useState('intro')
  const [startedAt, setStartedAt] = useState(null)
  const [results, setResults] = useState(null)
  const [saveState, setSaveState] = useState(null)

  const load = () => {
    setError(null)
    loadContent().then(setContent, setError)
  }
  useEffect(load, [])

  if (error) return <ErrorNote error={error} onRetry={load} />
  if (!content) return <Loading />

  const questions = diagnosticQuestions(content.questions)

  if (stage === 'intro') {
    return (
      <div>
        <p className="font-semibold text-muted">Free APUSH diagnostic</p>
        <h1 className={`${H1} mt-1`}>Find your weakest units in about 10 minutes.</h1>
        <ul className="mt-4 grid gap-1.5">
          <li>{questions.length} multiple-choice questions, one or two from each of the 9 units.</li>
          <li>Each one is built on a short source, like on the real exam.</li>
          <li>No login needed. You see your weakest units at the end.</li>
        </ul>
        <button
          type="button"
          onClick={() => {
            setStartedAt(new Date().toISOString())
            setStage('quiz')
          }}
          className={`${PRIMARY} mt-6`}
        >
          Start the diagnostic
        </button>
      </div>
    )
  }

  if (stage === 'quiz') {
    return (
      <Quiz
        questions={questions}
        onFinish={(finished) => {
          const result = {
            startedAt,
            completedAt: new Date().toISOString(),
            answers: finished.map((r) => ({ questionId: r.question.id, chosenIndex: r.chosenIndex })),
          }
          setResults(finished)
          setStage('results')
          if (session) {
            setSaveState('saving')
            saveDiagnosticToAccount(result).then(
              () => setSaveState('saved'),
              () => setSaveState('error'),
            )
          } else {
            setSaveState(writeLocalDiagnostic(result) ? 'local' : 'local-failed')
          }
        }}
      />
    )
  }

  return (
    <Results
      units={content.units}
      results={results}
      saveState={saveState}
      signedIn={Boolean(session)}
      onRetake={() => {
        setResults(null)
        setSaveState(null)
        setStage('intro')
        window.scrollTo(0, 0)
      }}
    />
  )
}
