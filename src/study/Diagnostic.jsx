import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { EVENTS, track } from '../analytics.js'
import { BUTTON_ON_NAVY } from '../buttons.js'
import { clearStartNow, firstStage, isStartNow } from '../startNow.js'
import Timeline from '../Timeline.jsx'
import { loadContent, recordDiagnosticStart } from './api.js'
import { DAILY_SESSION_LIMIT } from './days.js'
import { isSessionLimit } from './errors.js'
import HeardAbout from './HeardAbout.jsx'
import { claimHeardAbout, HEARD_ABOUT_SKIPPED } from './heardAbout.js'
import { ClockIcon, CloseIcon, PhoneIcon, SourcesIcon, UnlockIcon } from './icons.jsx'
import {
  clearDiagnosticProgress,
  readDiagnosticProgress,
  writeDiagnosticProgress,
  writeLocalDiagnostic,
} from './localDiagnostic.js'
import { diagnosticQuestions, unitTone, WEAK_UNIT_COUNT, weakUnitsFromDiagnostic } from './plan.js'
import Quiz from './Quiz.jsx'
import { saveDiagnosticToAccount } from './sync.js'
import {
  CARD,
  Disclaimer,
  ErrorScreen,
  H1,
  H1_BIG,
  H2,
  Link,
  Loading,
  OfflineBanner,
  Page,
  PRIMARY,
  SECONDARY,
  Segments,
  Spacer,
  TEXT_LINK,
  useAuth,
  useOnline,
} from './ui.jsx'

const MIN_LOADING_MS = 900

// The results page uses the landing page's navy buttons. The save box is
// navy, so its button is the white one.
const RESULTS_BUTTON = `${BUTTON_ON_NAVY} h-14 w-full px-5 text-[17px]`

function Feature({ icon, title, detail }) {
  return (
    <li className={`${CARD} flex items-center gap-4 rounded-xl p-4`}>
      <span className="shrink-0 text-muted">{icon}</span>
      <span>
        <strong className="block">{title}</strong>
        <span className="text-[15px] text-muted">{detail}</span>
      </span>
    </li>
  )
}

// Board 1
function Intro({ count, onStart }) {
  // Counted once each time the screen is shown.
  const counted = useRef(false)
  useEffect(() => {
    if (counted.current) return
    counted.current = true
    track(EVENTS.diagnosticIntroViewed)
  }, [])
  return (
    <Page>
      <p className="font-semibold text-muted">Free APUSH diagnostic</p>
      <h1 className={`${H1_BIG} mt-2`}>Find where to start</h1>
      <p className="mt-4 text-lg leading-[1.45]">{count} questions across all 9 units. You’ll see which ones to practice first.</p>
      <ul className="mt-7 grid list-none gap-3 p-0">
        <Feature icon={<ClockIcon />} title="About 10 minutes" detail="One question per screen" />
        <Feature icon={<SourcesIcon />} title="All 9 units, 1491 to today" detail="Most questions start from a short historical source" />
        <Feature icon={<UnlockIcon />} title="No login needed" detail="Save your results after, if you want" />
      </ul>
      <Spacer />
      <button type="button" onClick={onStart} className={PRIMARY}>
        Start the diagnostic
      </button>
      <p className="mt-3 text-center text-sm text-muted">Free. Not affiliated with College Board or AP.</p>
    </Page>
  )
}

// Board 3
function Resume({ progress, questions, units, signedIn, onContinue, onRestart }) {
  const done = progress.answers.length
  const left = questions.length - done
  const next = questions[done]
  const unit = units.find((u) => u.id === next?.unit_id)
  return (
    <Page>
      <p className="font-semibold text-muted">Free APUSH diagnostic</p>
      <h1 className={`${H1} mt-2`}>Pick up where you left off?</h1>
      <section className={`${CARD} mt-7 p-5`}>
        <div className="flex items-baseline justify-between text-[17px] font-semibold">
          <span>Your diagnostic</span>
          <span>
            {done} of {questions.length}
          </span>
        </div>
        <div className="mt-4">
          <Segments
            total={questions.length}
            filled={done}
            color="bg-ink"
            height="h-1.5"
            label={`Questions 1 to ${done} answered, ${done + 1} to ${questions.length} left`}
          />
        </div>
        <p className="mt-4 text-[15px] leading-[1.45] text-muted">
          {left} {left === 1 ? 'question' : 'questions'} left, about {left} {left === 1 ? 'minute' : 'minutes'}.
          {unit && ` Next up: Unit ${unit.id}, ${unit.period}.`}
        </p>
      </section>
      {!signedIn && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted">
          <PhoneIcon size={16} />
          Saved on this phone only, until you log in.
        </p>
      )}
      <Spacer />
      <button type="button" onClick={onContinue} className={PRIMARY}>
        Keep going
      </button>
      <button type="button" onClick={onRestart} className={`${SECONDARY} mt-3`}>
        Start over
      </button>
    </Page>
  )
}

// Board 2's top bar
function DiagnosticHeader({ index, total, unitId }) {
  const online = useOnline()
  return (
    <>
      {!online && <OfflineBanner />}
      <header className="sticky top-0 z-10 border-b border-ink/20 bg-page">
        <div className="mx-auto w-full max-w-xl px-4 pt-2 pb-3">
          <div className="flex h-12 items-center justify-between">
            <a
              href="/"
              aria-label="Leave the diagnostic. Your answers are saved on this phone."
              className="-ml-3 flex size-12 items-center justify-center text-ink"
            >
              <CloseIcon size={22} />
            </a>
            <span className="font-semibold">
              Question {index + 1} of {total}
            </span>
            <span className="w-12 text-right text-[15px] font-semibold text-muted">Unit {unitId}</span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-ink/10"
            role="progressbar"
            aria-valuenow={index}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label={`${index} of ${total} answered`}
          >
            <div className="h-full rounded-full bg-blue" style={{ width: `${(index / total) * 100}%` }} />
          </div>
        </div>
      </header>
    </>
  )
}

// Board 4
function Working({ count }) {
  return (
    <Page>
      <div role="status" className="flex flex-1 flex-col items-center justify-center pb-20 text-center">
        <div className="flex h-24 items-end gap-2" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <span
              key={i}
              className={`bar-rise h-24 w-[18px] rounded-[5px] ${[2, 4, 7].includes(i) ? 'bg-alarm' : 'bg-blue'}`}
              style={{ animationDelay: `${i * 0.1}s` }}
            />
          ))}
        </div>
        <h1 className="mt-8 font-display text-[32px] leading-[1.08] font-black tracking-[-0.02em]">Picking where to start…</h1>
        <p className="mt-3 text-[17px] leading-[1.45] text-muted">Checking your {count} answers across all 9 units.</p>
      </div>
    </Page>
  )
}

// Board 5
function Results({ units, results, saveState, signedIn, onRetake }) {
  const answers = results.map((r) => ({ unit_id: r.question.unit_id, is_correct: r.isCorrect }))
  const weak = weakUnitsFromDiagnostic(units, answers)
  const weakIds = new Set(weak.map((s) => s.unitId))
  const rightUnits = units.filter((u) => !weakIds.has(u.id) && answers.some((a) => a.unit_id === u.id))
  const correct = results.filter((r) => r.isCorrect).length
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? weak : weak.slice(0, WEAK_UNIT_COUNT)
  const hidden = weak.length - WEAK_UNIT_COUNT
  const focus = weak.slice(0, 3).map((s) => s.unitId)
  const focusText = focus.length > 1 ? `${focus.slice(0, -1).join(', ')} and ${focus.at(-1)}` : focus[0]

  return (
    <Page>
      <p className="font-semibold text-muted">Diagnostic done</p>
      <h1 className={`${H1_BIG} mt-1`}>
        You got{' '}
        <span className="tabular-nums">
          {correct} of {results.length}
        </span>
      </h1>
      <p className="mt-3 leading-normal">
        10 questions is a rough first read. Your daily sessions sharpen it.
      </p>

      {focus.length > 0 && (
        // A little wider than the page on a laptop, so the 9 units fit across.
        <div className="mt-6 rounded-2xl border-[1.5px] border-ink/15 bg-white p-3 lg:-mx-24 lg:p-5">
          <Timeline
            units={units}
            marked={focus}
            collapsible
            label={`The 9 APUSH units in order, with Units ${focusText} marked`}
          />
        </div>
      )}

      {weak.length > 0 ? (
        <>
          <h2 className={`${H2} mt-7`}>Where to start</h2>
          <p className="mt-1 text-[15px] leading-snug text-muted">The units you missed. We’ll start your practice here.</p>
          <ol id="where-to-start" className="mt-4 grid list-none gap-3 p-0">
            {shown.map((s, i) => (
              <li key={s.unitId} className={`${CARD} flex items-center gap-4 rounded-xl p-4`}>
                <span className={`w-5 font-display text-[30px] font-black ${unitTone(s) === 'partial' ? 'text-partial' : 'text-alarm-text'}`}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-[17px]">
                    Unit {s.unitId} · {s.unit.period}
                  </strong>
                  <span className="text-sm text-muted">
                    Missed {s.attempted - s.correct} of {s.attempted}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
              aria-controls="where-to-start"
              className="mt-1 min-h-12 cursor-pointer border-0 bg-transparent px-0 font-semibold text-ink underline underline-offset-4"
            >
              {showAll ? 'Show fewer' : `Show all ${weak.length}`}
            </button>
          )}
        </>
      ) : (
        <>
          <h2 className={`${H2} mt-7`}>No misses</h2>
          <p className="mt-1">You got every question right. Daily sessions still cover all 9 units.</p>
        </>
      )}

      {/* Right under the weak units, so a phone reaches the save button soon. */}
      <section className="on-ink mt-7 rounded-2xl bg-ink px-5 py-6 text-white">
        {signedIn ? (
          <>
            <h2 className="font-display text-[26px] leading-[1.1] font-black tracking-[-0.02em]">
              {saveState === 'error' ? 'We couldn’t save this one' : saveState === 'limit' ? 'Saved on this phone for now' : 'Saved to your account'}
            </h2>
            <p className="mt-3 leading-normal">
              {saveState === 'error'
                ? 'Your daily sessions still work and will find your weak units as you go.'
                : saveState === 'limit'
                  ? `You’ve started ${DAILY_SESSION_LIMIT} sessions in 24 hours, which is the limit. This moves to your account when you come back tomorrow.`
                  : `Each day: 15 minutes of questions${focus.length ? `, with more from Units ${focusText}` : ''}.`}
            </p>
            <Link to="/study" className={`${RESULTS_BUTTON} mt-5`}>
              {saveState === 'limit' ? 'See my progress' : 'Start today’s 15 minutes'}
            </Link>
          </>
        ) : (
          <>
            <h2 className="font-display text-[26px] leading-[1.1] font-black tracking-[-0.02em]">Save these and get a daily plan</h2>
            <p className="mt-3 leading-normal">
              Each day: 15 minutes of questions{focus.length ? `, with more from Units ${focusText}` : ''}.
            </p>
            {saveState === 'local-failed' && (
              <p className="mt-2 text-sm">This browser won’t keep your results until you log in, so log in now or you may need to retake it.</p>
            )}
            <Link to="/login" className={`${RESULTS_BUTTON} mt-5`}>
              Save my results
            </Link>
            <p className="mt-3 text-center text-sm">No password. We email you a login code.</p>
          </>
        )}
      </section>

      {rightUnits.length > 0 && (
        <>
          <p className="mt-7 mb-2 text-[15px] font-semibold">You got these right</p>
          <div className="flex flex-wrap gap-2">
            {rightUnits.map((u) => (
              <span key={u.id} className="rounded-full border-[1.5px] border-ink/15 bg-white px-3 py-2 text-sm font-semibold">
                Unit {u.id}
              </span>
            ))}
          </div>
        </>
      )}

      <button type="button" onClick={onRetake} className={`${TEXT_LINK} mt-4 w-full cursor-pointer text-blue`}>
        Retake the diagnostic
      </button>
      <Disclaimer className="mt-3" />
    </Page>
  )
}

export default function Diagnostic() {
  const { session } = useAuth()
  const [content, setContent] = useState(null)
  const [error, setError] = useState(null)
  const [progress, setProgress] = useState(readDiagnosticProgress)
  const [stage, setStage] = useState(() => firstStage({ hasProgress: Boolean(progress), startNow: isStartNow() }))
  const [results, setResults] = useState(null)
  const [saveState, setSaveState] = useState(null)
  const progressRef = useRef(progress)
  // "Where did you hear about Cramless?": null (not shown) | 'open' | the answer.
  const [heardAbout, setHeardAbout] = useState(null)

  const load = () => {
    setError(null)
    loadContent().then(setContent, setError)
  }
  useEffect(load, [])
  useEffect(clearStartNow, [])

  const begin = (fresh) => {
    const start = fresh ? { startedAt: new Date().toISOString(), answers: [] } : progressRef.current
    if (fresh) {
      clearDiagnosticProgress()
      track(EVENTS.diagnosticStarted)
      recordDiagnosticStart()
    }
    progressRef.current = start
    setProgress(start)
    setStage('quiz')
    window.scrollTo(0, 0)
  }

  // From the landing page: start as soon as the questions are here, before
  // the browser paints, so the start is counted as question 1 appears.
  useLayoutEffect(() => {
    if (stage === 'starting' && content) begin(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, content])

  const answerHeardAbout = (source) => {
    if (heardAbout !== 'open') return
    setHeardAbout(source)
    track(EVENTS.heardAbout, { source })
  }

  if (error) return <ErrorScreen error={error} onRetry={load} />
  if (!content || stage === 'starting') return <Loading />

  const questions = diagnosticQuestions(content.questions)

  const finish = async (finished) => {
    setStage('working')
    const started = Date.now()
    const all = progressRef.current.answers
    const result = {
      startedAt: progressRef.current.startedAt,
      completedAt: new Date().toISOString(),
      answers: all,
    }
    const scored = all
      .map((a) => content.byId.get(a.questionId))
      .map((question, i) => question && { question, chosenIndex: all[i].chosenIndex, isCorrect: all[i].chosenIndex === question.answer_index })
      .filter(Boolean)
    // The score and the 3 weakest unit ids only: never the answers themselves.
    const weakUnitIds = weakUnitsFromDiagnostic(
      content.units,
      scored.map((r) => ({ unit_id: r.question.unit_id, is_correct: r.isCorrect })),
    )
      .slice(0, WEAK_UNIT_COUNT)
      .map((s) => s.unitId)
    track(EVENTS.diagnosticCompleted, { score: scored.filter((r) => r.isCorrect).length, weak_unit_ids: weakUnitIds })
    let state
    if (session) {
      state = await saveDiagnosticToAccount(result).then(
        () => 'saved',
        // Over the daily limit, it waits on this phone and is saved later.
        (error) => (isSessionLimit(error) && writeLocalDiagnostic(result) ? 'limit' : 'error'),
      )
    } else {
      state = writeLocalDiagnostic(result) ? 'local' : 'local-failed'
    }
    clearDiagnosticProgress()
    const wait = MIN_LOADING_MS - (Date.now() - started)
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    setResults(scored.length ? scored : finished)
    setSaveState(state)
    setStage('results')
    window.scrollTo(0, 0)
  }

  if (stage === 'intro') return <Intro count={questions.length} onStart={() => begin(true)} />
  if (stage === 'resume' && progress) {
    return (
      <Resume
        progress={progress}
        questions={questions}
        units={content.units}
        signedIn={Boolean(session)}
        onContinue={() => begin(false)}
        onRestart={() => begin(true)}
      />
    )
  }
  if (stage === 'working') return <Working count={questions.length} />
  if (stage === 'results') {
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

  // The quiz. Answers are saved on this phone as the student goes, so they
  // can leave (the X) and pick up later.
  const done = progressRef.current?.answers.length ?? 0
  const initialResults = (progressRef.current?.answers ?? []).map((a) => {
    const question = content.byId.get(a.questionId)
    return { question, chosenIndex: a.chosenIndex, isCorrect: a.chosenIndex === question?.answer_index }
  })
  return (
    <Quiz
      questions={questions}
      startIndex={Math.min(done, questions.length - 1)}
      initialResults={initialResults}
      hint="Tap an answer. You’ll see if it’s right before moving on."
      renderHeader={({ index, total }) => <DiagnosticHeader index={index} total={total} unitId={questions[index].unit_id} />}
      onAnswer={(question, chosenIndex) => {
        const answers = progressRef.current.answers.filter((a) => a.questionId !== question.id)
        progressRef.current = { ...progressRef.current, answers: [...answers, { questionId: question.id, chosenIndex }] }
        writeDiagnosticProgress(progressRef.current)
        if (claimHeardAbout(questions.indexOf(question))) setHeardAbout('open')
      }}
      // Moving on without tapping an option counts as skipping it.
      // Either way it is done, so a retake doesn't show it again.
      onNext={() => {
        answerHeardAbout(HEARD_ABOUT_SKIPPED)
        setHeardAbout(null)
      }}
      feedbackExtra={(index) => index === 0 && heardAbout && <HeardAbout answer={heardAbout} onAnswer={answerHeardAbout} />}
      onFinish={finish}
    />
  )
}
