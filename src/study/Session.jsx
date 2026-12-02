import { useEffect, useRef, useState } from 'react'
import { completeSession, loadContent, loadMyHistory, recordAnswer, startSession } from './api.js'
import { percent, pickDailyQuestions } from './plan.js'
import Quiz from './Quiz.jsx'
import { ErrorNote, H1, H2, Link, Loading, PRIMARY, SECONDARY } from './ui.jsx'

const TARGET_SECONDS = 15 * 60

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

function Timer({ startedAt }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000))
  const over = elapsed >= TARGET_SECONDS
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span className="text-muted">Today’s session</span>
        <span className={over ? 'text-ink' : 'text-muted'} aria-label={`${clock(elapsed)} elapsed of 15 minutes`}>
          {clock(elapsed)} / 15:00
        </span>
      </div>
      {over && (
        <p role="status" className="mt-2 rounded-lg bg-marker px-3 py-2 font-semibold">
          15 minutes are up. You can stop after this question, or keep going.
        </p>
      )}
    </div>
  )
}

function Summary({ results, units, score, onAgain }) {
  const byUnit = units
    .map((u) => {
      const mine = results.filter((r) => r.question.unit_id === u.id)
      return { unit: u, attempted: mine.length, correct: mine.filter((r) => r.isCorrect).length }
    })
    .filter((u) => u.attempted > 0)
  const correct = score?.num_correct ?? results.filter((r) => r.isCorrect).length
  const total = score?.num_questions ?? results.length

  return (
    <div>
      <p className="font-semibold text-muted">Session done</p>
      <h1 className={`${H1} mt-1`}>
        {correct} of {total} right ({percent(correct, total)}%)
      </h1>
      <section className="mt-6">
        <h2 className={H2}>By unit</h2>
        <ul className="mt-3 divide-y divide-ink/15 rounded-xl border-[1.5px] border-ink/20 bg-white">
          {byUnit.map(({ unit, attempted, correct: c }) => (
            <li key={unit.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span>
                <span className="font-bold">Unit {unit.id}</span> <span className="text-muted">{unit.period}</span>
              </span>
              <span className="shrink-0 font-bold">
                {c}/{attempted}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Link to="/study" className={PRIMARY}>
          See my progress
        </Link>
        <button type="button" onClick={onAgain} className={SECONDARY}>
          Do another round
        </button>
      </div>
    </div>
  )
}

export default function Session() {
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState(null)
  const [results, setResults] = useState(null)
  const [score, setScore] = useState(null)
  const [finishError, setFinishError] = useState(null)
  const [round, setRound] = useState(0)
  const sessionId = useRef(null)

  useEffect(() => {
    let cancelled = false
    setPlan(null)
    setResults(null)
    setScore(null)
    setError(null)
    sessionId.current = null
    Promise.all([loadContent(), loadMyHistory()])
      .then(async ([content, history]) => {
        const picked = pickDailyQuestions({ units: content.units, questions: content.questions, history })
        // The session is logged as soon as it starts; it only counts as
        // completed once the student finishes it.
        if (cancelled) return
        const id = await startSession('daily')
        if (cancelled) return
        sessionId.current = id
        setPlan({ ...picked, units: content.units, startedAt: Date.now() })
      })
      .catch((err) => !cancelled && setError(err))
    return () => {
      cancelled = true
    }
  }, [round])

  const finish = async (finished) => {
    setResults(finished)
    setFinishError(null)
    try {
      setScore(await completeSession(sessionId.current))
    } catch (err) {
      setFinishError(err)
    }
  }

  if (error) return <ErrorNote error={error} onRetry={() => setRound((r) => r + 1)} />
  if (!plan) return <Loading label="Picking today’s questions…" />

  if (results) {
    return (
      <>
        {finishError && (
          <div className="mb-4">
            <ErrorNote error={new Error('Your session did not finish saving.')} onRetry={() => finish(results)} />
          </div>
        )}
        <Summary results={results} units={plan.units} score={score} onAgain={() => setRound((r) => r + 1)} />
      </>
    )
  }

  return (
    <Quiz
      key={round}
      questions={plan.questions}
      header={<Timer startedAt={plan.startedAt} />}
      onAnswer={(question, chosenIndex) => recordAnswer(sessionId.current, question.id, chosenIndex)}
      onFinish={finish}
    />
  )
}
