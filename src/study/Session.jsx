import { useEffect, useRef, useState } from 'react'
import { EVENTS, track } from '../analytics.js'
import { completeFinishedSessions, completeSession, loadContent, loadMyHistory, loadMySessions, loadOpenSession, recordAnswer, startSession } from './api.js'
import { clock, completedDays, currentStreak, DAILY_SESSION_LIMIT, dayKey, MIN_DAILY_ANSWERS, startOfDay } from './days.js'
import { isSessionLimit } from './errors.js'
import { ClockIcon, CloseIcon, FlameIcon, RepeatIcon } from './icons.jsx'
import { hasSeenAllNote, markSeenAllNote, readTimer, writeTimer } from './localDiagnostic.js'
import { percent, pickDailyQuestions, rankUnits, unitCoverage, unitStats, WEAK_UNIT_COUNT } from './plan.js'
import Quiz from './Quiz.jsx'
import {
  CARD,
  ErrorScreen,
  H1,
  H2,
  IconTile,
  Link,
  Loading,
  navigate,
  OfflineBanner,
  Page,
  PRIMARY,
  SECONDARY,
  Segments,
  Sheet,
  Spacer,
  useAuth,
  useLocation,
  useOnline,
} from './ui.jsx'

const TARGET_SECONDS = 15 * 60

// Counts up while the session is open on screen, and remembers its time on
// this phone so a resumed session carries on from where it was.
function useSessionClock(sessionIdRef, initial, running) {
  const [seconds, setSeconds] = useState(initial)
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      setSeconds((s) => {
        const next = s + 1
        if (sessionIdRef.current) writeTimer(sessionIdRef.current, next)
        return next
      })
    }, 1000)
    return () => clearInterval(t)
  }, [running, sessionIdRef])
  return seconds
}

// Board 15's top bar.
function SessionHeader({ index, total, seconds, answered, onQuit, onEnd }) {
  const online = useOnline()
  const over = seconds >= TARGET_SECONDS
  return (
    <>
      {!online && <OfflineBanner />}
      <header className="sticky top-0 z-10 border-b border-ink/20 bg-page">
        <div className="mx-auto w-full max-w-xl px-4 pt-2 pb-3">
          <div className="flex h-12 items-center justify-between">
            <button
              type="button"
              onClick={onQuit}
              aria-label="Quit session"
              className="-ml-3 flex size-12 cursor-pointer items-center justify-center border-0 bg-transparent text-ink"
            >
              <CloseIcon size={22} />
            </button>
            <span className="font-semibold">
              Question {index + 1} of {total}
            </span>
            <span
              className="flex items-center gap-2 rounded-full border-[1.5px] border-ink/15 bg-white px-3 py-1 text-sm font-semibold tabular-nums"
              aria-label={`${clock(seconds)} so far`}
            >
              <ClockIcon size={16} />
              {clock(seconds)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
            <div className="h-full rounded-full bg-blue" style={{ width: `${(index / total) * 100}%` }} />
          </div>
          {over && (
            <div role="status" className="mt-3 flex items-center gap-3 rounded-lg bg-marker px-3 py-2 text-[15px] font-semibold">
              {answered >= MIN_DAILY_ANSWERS ? (
                <>
                  <span className="flex-1">15 minutes are up. End here and today counts, or keep going.</span>
                  <button
                    type="button"
                    onClick={onEnd}
                    className="min-h-12 shrink-0 cursor-pointer rounded-lg border-2 border-ink bg-white px-3 font-semibold text-ink"
                  >
                    End session
                  </button>
                </>
              ) : (
                <span>
                  15 minutes are up. Answer {MIN_DAILY_ANSWERS - answered} more for today to count, or keep going.
                </span>
              )}
            </div>
          )}
        </div>
      </header>
    </>
  )
}

// Board 18
function QuitSheet({ answered, total, onKeepGoing, onQuit, onEnd }) {
  const left = total - answered
  const canEnd = answered >= MIN_DAILY_ANSWERS
  return (
    <Sheet labelledBy="quit-title" describedBy="quit-desc" onClose={onKeepGoing}>
      <h2 id="quit-title" className="font-display text-[30px] leading-[1.08] font-black tracking-[-0.02em]">
        {canEnd ? 'End today’s session?' : 'Quit today’s session?'}
      </h2>
      <p id="quit-desc" className="mt-3 text-[17px] leading-normal">
        {canEnd
          ? `You’ve answered ${answered} of ${total}. That’s enough for today to count.`
          : `You’ve answered ${answered} of ${total}. They’re saved, and you can pick up from Home any time today. Today counts once you’ve answered ${MIN_DAILY_ANSWERS}.`}
      </p>
      <div className="mt-4 flex items-center gap-3 rounded-xl bg-page p-3">
        <ClockIcon size={20} />
        <span className="text-[15px]">
          About {left} {left === 1 ? 'minute' : 'minutes'} left to finish.
        </span>
      </div>
      <button type="button" onClick={onKeepGoing} autoFocus className={`${PRIMARY} mt-5`}>
        Keep going
      </button>
      {canEnd ? (
        <button type="button" onClick={onEnd} className={`${SECONDARY} mt-3`}>
          End and count today
        </button>
      ) : (
        <button type="button" onClick={onQuit} className={`${SECONDARY} mt-3`}>
          Quit session
        </button>
      )}
    </Sheet>
  )
}

// Board 19
function SeenEveryQuestion({ header, unit, coverage, onContinue }) {
  return (
    <div className="flex min-h-svh flex-col">
      {header}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-7 pb-6">
        <div className="flex size-14 items-center justify-center rounded-[14px] border-[1.5px] border-ink/20 bg-white">
          <RepeatIcon size={30} />
        </div>
        <h1 className="mt-5 font-display text-[36px] leading-[1.05] font-black tracking-[-0.03em]">
          You’ve seen every Unit {unit.id} question
        </h1>
        <p className="mt-3 text-[17px] leading-normal">
          That’s all {coverage.total}. From now on, Unit {unit.id} questions are repeats, starting with the ones you got wrong.
        </p>
        <section className={`${CARD} mt-5 rounded-xl p-4`}>
          <div className="flex items-baseline justify-between">
            <strong>
              Unit {unit.id} · {unit.period}
            </strong>
            <span className="font-semibold">
              {coverage.lastRight} of {coverage.total} right
            </span>
          </div>
          <div className="mt-3">
            <Segments
              total={coverage.total}
              filled={coverage.lastRight}
              height="h-2"
              label={`${coverage.lastRight} right, ${coverage.lastWrong} wrong`}
            />
          </div>
          <p className="mt-3 text-[15px] text-muted">
            Next: {coverage.lastWrong > 0 ? `the ${coverage.lastWrong} you missed, then ` : ''}the ones you saw longest ago.
          </p>
        </section>
        <Spacer />
        <button type="button" onClick={onContinue} autoFocus className={PRIMARY}>
          Got it, keep going
        </button>
      </main>
    </div>
  )
}

// Board 20
function Summary({ results, units, focus, score, seconds, streak, streakBefore, countsToday, bestBefore, finishError, onRetry, onAgain }) {
  const correct = score?.num_correct ?? results.filter((r) => r.isCorrect).length
  const total = score?.num_questions ?? results.length
  const pct = percent(correct, total)
  const byUnit = units
    .map((u) => {
      const mine = results.filter((r) => r.question.unit_id === u.id)
      return { unit: u, attempted: mine.length, correct: mine.filter((r) => r.isCorrect).length }
    })
    .filter((u) => u.attempted > 0)
    .sort((a, b) => Number(focus.includes(b.unit.id)) - Number(focus.includes(a.unit.id)) || a.unit.id - b.unit.id)
  const missed = results.filter((r) => !r.isCorrect)

  return (
    <Page>
      {finishError && (
        <div role="alert" className="mb-4 rounded-xl bg-alarm-soft p-4 text-alarm-deep">
          <p className="font-semibold">Your session didn’t finish saving, so it won’t count yet.</p>
          <button type="button" onClick={onRetry} className={`${SECONDARY} mt-3 h-12`}>
            Try again
          </button>
        </div>
      )}
      <p className="font-semibold text-muted">Session done · {clock(seconds)}</p>
      <h1 className="mt-1 font-display text-[48px] leading-none font-black tracking-[-0.03em] tabular-nums">
        <span className="bg-marker px-1">
          {correct} of {total}
        </span>{' '}
        right
      </h1>
      <p className="mt-3 text-lg tabular-nums">
        {pct}%.{bestBefore !== null && pct > bestBefore ? ' Your best session yet.' : ''}
      </p>

      {!finishError && (
        <section className="mt-5 flex items-center gap-3 rounded-[14px] bg-ink px-4 py-4 text-white">
          <FlameIcon size={30} className="shrink-0 text-marker" />
          <p className="flex-1">
            <strong className="block text-lg">{streak}-day streak</strong>
            <span className="text-sm">
              {countsToday
                ? streakBefore > 0
                  ? `Up from ${streakBefore}. See you tomorrow.`
                  : 'Day one. See you tomorrow.'
                : 'Today already counted. Extra practice still helps.'}
            </span>
          </p>
        </section>
      )}

      <h2 className={`${H2} mt-7`}>By unit</h2>
      <ul className={`${CARD} mt-3 list-none divide-y divide-ink/10 rounded-[14px] p-0`}>
        {byUnit.map(({ unit, attempted, correct: c }) => (
          <li key={unit.id} className="flex items-center justify-between px-4 py-3">
            <span>
              <strong>Unit {unit.id}</strong>{' '}
              <span className="text-muted">{focus.includes(unit.id) ? 'Focus' : unit.period}</span>
            </span>
            <strong className="tabular-nums">
              {c}/{attempted}
            </strong>
          </li>
        ))}
      </ul>

      {missed.length > 0 && (
        <>
          <h2 className={`${H2} mt-7`}>Questions you missed</h2>
          <ul className="mt-3 grid list-none gap-3 p-0">
            {missed.map((r) => (
              <li key={r.question.id} className="rounded-xl border-[1.5px] border-ink/20 bg-white p-4">
                <span className="text-[13px] font-semibold text-muted">Unit {r.question.unit_id}</span>
                <p className="mt-1 leading-snug font-semibold">{r.question.prompt}</p>
                <p className="mt-3 flex gap-2 text-[15px] leading-snug">
                  <span className="w-[92px] shrink-0 font-semibold text-alarm-deep">You picked</span>
                  <span>{r.question.choices[r.chosenIndex]}</span>
                </p>
                <p className="mt-2 flex gap-2 text-[15px] leading-snug">
                  <span className="w-[92px] shrink-0 font-semibold text-blue-deep">Right answer</span>
                  <span>{r.question.choices[r.question.answer_index]}</span>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">Missed questions go back into your question pool.</p>
        </>
      )}

      <Link to="/study" className={`${PRIMARY} mt-6`}>
        See my progress
      </Link>
      <button type="button" onClick={onAgain} className={`${SECONDARY} mt-3`}>
        Do another round
      </button>
    </Page>
  )
}

// The database refused a new session: this account has started too many today.
function SessionLimit() {
  return (
    <Page>
      <div role="alert" className="flex flex-1 flex-col">
        <IconTile>
          <ClockIcon size={30} />
        </IconTile>
        <h1 className={`${H1} mt-5`}>That’s enough for today</h1>
        <p className="mt-3 text-lg leading-[1.45]">
          You’ve started {DAILY_SESSION_LIMIT} sessions in the last 24 hours, which is the limit. Your answers from those
          sessions are saved. Get some rest and come back tomorrow.
        </p>
        <Spacer />
        <Link to="/study" className={PRIMARY}>
          See my progress
        </Link>
      </div>
    </Page>
  )
}

export default function Session() {
  const { search } = useLocation()
  const fresh = new URLSearchParams(search).has('again')
  const [round, setRound] = useState(0)
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState(null)
  const [results, setResults] = useState(null)
  const [score, setScore] = useState(null)
  const [finishError, setFinishError] = useState(null)
  const [limited, setLimited] = useState(false)
  const [quitOpen, setQuitOpen] = useState(false)
  const [answeredCount, setAnsweredCount] = useState(0)
  const sessionId = useRef(null)
  const starting = useRef(null)
  const dismissed = useRef(new Set())
  // Every answer given in this session, for ending it early.
  const given = useRef([])
  const { timeZone: tz } = useAuth()
  const seconds = useSessionClock(sessionId, plan?.initialSeconds ?? 0, Boolean(plan) && !results)

  useEffect(() => {
    let cancelled = false
    setPlan(null)
    setResults(null)
    setScore(null)
    setError(null)
    setFinishError(null)
    sessionId.current = null
    starting.current = null
    given.current = []
    const since = startOfDay(new Date(), tz).toISOString()
    Promise.all([loadContent(), loadMyHistory()])
      .then(async ([content, history]) => {
        // A session whose final save failed still counts.
        await completeFinishedSessions(history, tz)
        const [sessions, open] = await Promise.all([loadMySessions(), fresh || round > 0 ? null : loadOpenSession(since)])
        return [content, history, sessions, open]
      })
      .then(([content, history, sessions, open]) => {
        if (cancelled) return
        const ranked = rankUnits(unitStats(content.units, history))
        const focus = history.length ? ranked.slice(0, WEAK_UNIT_COUNT).map((s) => s.unitId) : []
        const base = { content, history, sessions, focus }
        const seenAll = (before) =>
          new Set(
            content.units
              .map((u) => u.id)
              .filter((id) => {
                if (hasSeenAllNote(id)) return false
                const c = unitCoverage(content.questions, before, id)
                return c.total > 0 && c.seen >= c.total
              }),
          )

        // Pick up a session quit earlier today.
        const done = open ? history.filter((h) => h.session_id === open.id) : []
        const openQuestions = open ? open.question_ids.map((id) => content.byId.get(id)).filter(Boolean) : []
        if (open && done.length && openQuestions.length && done.length < openQuestions.length) {
          const answeredIds = new Set(done.map((h) => h.question_id))
          const ordered = [...openQuestions.filter((q) => answeredIds.has(q.id)), ...openQuestions.filter((q) => !answeredIds.has(q.id))]
          const initialResults = ordered
            .filter((q) => answeredIds.has(q.id))
            .map((q) => {
              const h = done.find((d) => d.question_id === q.id)
              return { question: q, chosenIndex: h.chosen_index, isCorrect: h.is_correct }
            })
          sessionId.current = open.id
          given.current = [...initialResults]
          setAnsweredCount(initialResults.length)
          // History before this session, for the "seen every question" note.
          const before = history.filter((h) => h.session_id !== open.id)
          setPlan({ ...base, before, seenAllUnits: seenAll(before), questions: ordered, startIndex: initialResults.length, initialResults, initialSeconds: readTimer(open.id) })
          return
        }

        const picked = pickDailyQuestions({ units: content.units, questions: content.questions, history })
        setAnsweredCount(0)
        setPlan({ ...base, before: history, seenAllUnits: seenAll(history), questions: picked.questions, startIndex: 0, initialResults: [], initialSeconds: 0 })
        track(EVENTS.dailySessionStarted)
      })
      .catch((err) => !cancelled && setError(err))
    return () => {
      cancelled = true
    }
  }, [round, fresh])

  // The session is saved when the first answer comes in, with the questions
  // picked for it, so a student who quits can pick up where they left off.
  const ensureSession = () => {
    if (sessionId.current) return Promise.resolve(sessionId.current)
    starting.current ??= startSession('daily', { questionIds: plan.questions.map((q) => q.id) })
      .then((id) => {
        sessionId.current = id
        writeTimer(id, seconds)
        return id
      })
      .catch((err) => {
        starting.current = null
        if (isSessionLimit(err)) setLimited(true)
        throw err
      })
    return starting.current
  }

  const finish = async (finished) => {
    setResults(finished)
    setFinishError(null)
    try {
      setScore(await completeSession(sessionId.current))
      track(EVENTS.dailySessionCompleted, { answered: finished.length })
    } catch (err) {
      setFinishError(err)
    }
  }

  // From 10 answers a student may stop and still have today count.
  const endEarly = () => {
    if (given.current.length >= MIN_DAILY_ANSWERS) finish([...given.current])
  }

  if (error) return <ErrorScreen error={error} onRetry={() => setRound((r) => r + 1)} />
  if (limited) return <SessionLimit />
  if (!plan) return <Loading label="Picking today’s questions…" />

  if (results) {
    const now = new Date()
    const before = completedDays(plan.sessions, tz)
    const countsToday = !score ? false : !before.has(dayKey(now, tz))
    const after = new Set(before)
    if (score) after.add(dayKey(now, tz))
    const priorDaily = plan.sessions.filter((s) => s.kind === 'daily' && s.num_questions > 0)
    const bestBefore = priorDaily.length ? Math.max(...priorDaily.map((s) => percent(s.num_correct, s.num_questions))) : null
    return (
      <Summary
        results={results}
        units={plan.content.units}
        focus={plan.focus}
        score={score}
        seconds={seconds}
        streak={currentStreak(after, now, tz)}
        streakBefore={currentStreak(before, now, tz)}
        countsToday={countsToday}
        bestBefore={bestBefore}
        finishError={finishError}
        onRetry={() => finish(results)}
        onAgain={() => {
          if (fresh) setRound((r) => r + 1)
          else navigate('/session?again=1')
        }}
      />
    )
  }

  const total = plan.questions.length
  const header = (index) => (
    <SessionHeader
      index={index}
      total={total}
      seconds={seconds}
      answered={answeredCount}
      onQuit={() => (answeredCount > 0 ? setQuitOpen(true) : navigate('/study'))}
      onEnd={endEarly}
    />
  )

  // Board 19: before the first question in a unit whose every question the
  // student had already seen when the session started. Once per unit.
  const interstitial = (question, index, onContinue) => {
    const unitId = question.unit_id
    if (index < plan.startIndex || !plan.seenAllUnits.has(unitId) || dismissed.current.has(unitId)) return null
    return (
      <SeenEveryQuestion
        header={header(index)}
        unit={plan.content.units.find((u) => u.id === unitId)}
        coverage={unitCoverage(plan.content.questions, plan.before, unitId)}
        onContinue={() => {
          dismissed.current.add(unitId)
          markSeenAllNote(unitId)
          onContinue()
        }}
      />
    )
  }

  return (
    <>
      <Quiz
        key={`${round}-${fresh}`}
        questions={plan.questions}
        startIndex={plan.startIndex}
        initialResults={plan.initialResults}
        finishLabel="See my results"
        renderHeader={({ index }) => header(index)}
        unitLine={(q) => `Unit ${q.unit_id} · ${plan.focus.includes(q.unit_id) ? 'Focus unit' : plan.content.units.find((u) => u.id === q.unit_id)?.period}`}
        interstitial={interstitial}
        onAnswer={async (question, chosenIndex) => {
          const id = await ensureSession()
          await recordAnswer(id, question.id, chosenIndex)
          if (!given.current.some((r) => r.question.id === question.id)) {
            given.current.push({ question, chosenIndex, isCorrect: chosenIndex === question.answer_index })
          }
          setAnsweredCount(given.current.length)
        }}
        onFinish={finish}
      />
      {quitOpen && (
        <QuitSheet
          answered={answeredCount}
          total={total}
          onKeepGoing={() => setQuitOpen(false)}
          onQuit={() => {
            setQuitOpen(false)
            navigate('/study')
          }}
          onEnd={() => {
            setQuitOpen(false)
            endEarly()
          }}
        />
      )}
    </>
  )
}

