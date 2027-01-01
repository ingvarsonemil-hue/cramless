import { useEffect, useState } from 'react'
import { completeFinishedSessions, completeSession, loadContent, loadMyHistory, loadMySessions, loadOpenSession } from './api.js'
import {
  brokenStreak,
  completedDays,
  currentStreak,
  dayKey,
  daysUntilExam,
  examHasPassed,
  MIN_DAILY_ANSWERS,
  firstDayOf,
  longestStreak,
  startOfDay,
  timeOfDay,
  weekStrip,
} from './days.js'
import { CalendarIcon, CheckIcon, CloseIcon, FlameIcon } from './icons.jsx'
import { biggestImprovement, DAILY_QUESTIONS, percent, rankUnits, unitMoves, unitStats, unitTone, WEAK_UNIT_COUNT } from './plan.js'
import {
  Bar,
  CARD,
  ErrorScreen,
  H1,
  H1_BIG,
  H2,
  Link,
  Loading,
  Page,
  PRIMARY,
  SECONDARY,
  Segments,
  Spacer,
  TEXT_LINK,
  useAuth,
} from './ui.jsx'

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const listUnits = (ids) => (ids.length > 1 ? `${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}` : String(ids[0] ?? ''))

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function StatTiles({ streak, days }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-[14px] bg-ink p-4 text-white">
        <FlameIcon size={26} className="text-marker" />
        <p className="mt-2 font-display text-[34px] leading-none font-black tabular-nums">{plural(streak, 'day')}</p>
        <p className="mt-1 text-sm">streak</p>
      </div>
      <div className={`${CARD} rounded-[14px] p-4`}>
        <CalendarIcon size={26} className="text-blue" />
        <p className="mt-2 font-display text-[34px] leading-none font-black tabular-nums">{days}</p>
        <p className="mt-1 text-sm text-muted">{days === 1 ? 'day' : 'days'} until May 7</p>
      </div>
    </div>
  )
}

function FocusChips({ ids, withPeriod, units }) {
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <span key={id} className="rounded-full bg-alarm-soft px-3 py-2 text-sm font-semibold text-alarm-deep">
          Unit {id}
          {withPeriod && ` · ${units.find((u) => u.id === id)?.period}`}
        </span>
      ))}
    </div>
  )
}

const DOT_LABEL = { done: 'Done', today: 'Today, not done yet', missed: 'Missed', next: 'Coming up', before: 'Before you started' }
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function WeekStrip({ strip, dark = false }) {
  return (
    <ol className="grid list-none grid-cols-7 gap-2 p-0 text-center">
      {strip.map((d, i) => {
        const isToday = d.isToday
        let dot
        if (d.status === 'done') {
          dot = (
            <span
              className={`flex size-8 items-center justify-center rounded-full ${dark && isToday ? 'bg-marker text-ink' : 'bg-blue text-white'}`}
            >
              <CheckIcon size={16} />
            </span>
          )
        } else if (d.status === 'today') {
          dot = <span className={`block size-8 rounded-full border-[2.5px] ${dark ? 'border-marker' : 'border-blue bg-white'}`} />
        } else if (d.status === 'missed') {
          dot = (
            <span className={`flex size-8 items-center justify-center rounded-full border-2 ${dark ? 'border-alarm text-alarm' : 'border-alarm-text text-alarm-text'}`}>
              <CloseIcon size={14} />
            </span>
          )
        } else {
          dot = <span className={`block size-8 rounded-full border-[1.5px] border-dashed ${dark ? 'border-white/45' : 'border-ink/30'}`} />
        }
        return (
          <li key={d.key} aria-label={`${DAY_NAMES[i]}: ${DOT_LABEL[d.status]}`}>
            <span aria-hidden="true" className={`block text-[13px] font-semibold ${dark ? (isToday ? 'text-marker' : '') : 'text-muted'}`}>
              {d.label}
            </span>
            <span aria-hidden="true" className="mt-2 flex justify-center">
              {dot}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function TodayCard({ focus, title = 'Today’s 15 minutes', body, cta = 'Start today’s session' }) {
  return (
    <section className={`${CARD} p-5`}>
      <h2 className="font-display text-[32px] leading-[1.05] font-black tracking-[-0.02em]">{title}</h2>
      <p className="mt-2 leading-[1.45]">{body}</p>
      {focus.length > 0 && (
        <div className="mt-3">
          <FocusChips ids={focus} />
        </div>
      )}
      <Link to="/session" className={`${PRIMARY} mt-4`}>
        {cta}
      </Link>
    </section>
  )
}

function UnitProgress({ data, focusIds, mode = 'percent' }) {
  const stats = unitStats(data.units, data.history)
  return (
    <ul className="mt-3 grid list-none gap-2 p-0">
      {stats.map((s) => {
        const pct = percent(s.correct, s.attempted)
        const focus = focusIds.includes(s.unitId)
        return (
          <li key={s.unitId} className={`${CARD} rounded-xl px-4 py-3`}>
            <div className="flex items-baseline justify-between gap-3">
              <span>
                <strong>Unit {s.unitId}</strong> <span className="text-muted">{s.unit.period}</span>
              </span>
              <strong className={`tabular-nums ${mode !== 'count' ? '' : unitTone(s) === 'wrong' ? 'text-alarm-text' : unitTone(s) === 'partial' ? 'text-partial' : ''}`}>
                {mode === 'count' ? (s.attempted ? `${s.correct}/${s.attempted}` : '–') : pct === null ? '–' : `${pct}%`}
              </strong>
            </div>
            {mode === 'percent' && (
              <div className="mt-2">
                <Bar value={pct} tone={focus ? 'alarm' : 'blue'} />
              </div>
            )}
            {mode === 'percent' && (focus || !s.attempted) && (
              <p className={`mt-2 text-[13px] font-semibold ${focus ? 'text-alarm-text' : 'text-muted'}`}>
                {focus ? 'Focus unit' : 'Not practiced yet'}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function ProgressSection({ data, focusIds }) {
  return (
    <section className="mt-7">
      <h2 className={H2}>Progress by unit</h2>
      <p className="mt-1 text-sm text-muted">Percent right across all your answers.</p>
      <UnitProgress data={data} focusIds={focusIds} />
    </section>
  )
}

// ---------------------------------------------------------------------------
// Home states
// ---------------------------------------------------------------------------

// Board 10: diagnostic saved, no daily session yet.
function FirstVisit({ data, focus, days }) {
  const hasDiagnostic = data.sessions.some((s) => s.kind === 'diagnostic')
  return (
    <>
      <p className="font-semibold text-muted">
        {days} {days === 1 ? 'day' : 'days'} until the APUSH exam · May 7
      </p>
      <h1 className={`${H1} mt-2`}>Your plan starts today</h1>
      <p className="mt-3 text-lg leading-[1.45]">
        {hasDiagnostic
          ? 'Your diagnostic is saved. Your first session leans on the units you missed.'
          : 'Take the free diagnostic first so your sessions know where to focus, or jump straight in.'}
      </p>
      <section className={`${CARD} mt-6 p-5`}>
        {focus.length > 0 && (
          <>
            <p className="text-sm font-semibold text-muted">Focus units</p>
            <div className="mt-3">
              <FocusChips ids={focus} withPeriod units={data.units} />
            </div>
          </>
        )}
        {!hasDiagnostic && (
          <Link to="/diagnostic" className={`${SECONDARY} mb-3`}>
            Take the diagnostic
          </Link>
        )}
        <Link to="/session" className={`${PRIMARY} ${focus.length ? 'mt-5' : ''}`}>
          Start your first session
        </Link>
        <p className="mt-3 text-center text-sm text-muted">15 questions · about 15 minutes</p>
      </section>
      <section className="mt-4 flex items-center gap-4 rounded-2xl border-[1.5px] border-dashed border-ink/30 p-4">
        <FlameIcon filled={false} size={34} className="shrink-0 text-muted" />
        <p className="text-[15px] leading-[1.45]">
          <strong>No streak yet.</strong> Finish one session a day to start one.
        </p>
      </section>
      {data.history.length > 0 && (
        <section className="mt-8">
          <h2 className={H2}>Progress by unit</h2>
          <p className="mt-1 text-sm text-muted">From your diagnostic, one or two questions per unit.</p>
          <UnitProgress data={data} focusIds={focus} mode="count" />
        </section>
      )}
    </>
  )
}

// Board 11
function NormalDay({ data, focus, streak, days, strip }) {
  return (
    <>
      <StatTiles streak={streak} days={days} />
      <div className="mt-4">
        <TodayCard focus={focus} body={`${DAILY_QUESTIONS} questions. 9 from your focus units, 6 to keep the rest fresh.`} />
      </div>
      <section className={`${CARD} mt-4 px-4 py-4`}>
        <p className="text-[15px] font-semibold">This week</p>
        <div className="mt-3">
          <WeekStrip strip={strip} />
        </div>
      </section>
      <ProgressSection data={data} focusIds={focus} />
    </>
  )
}

// Board 11b: a session quit halfway today.
function ResumeDay({ data, open, streak, days, focus, tz, onEnded }) {
  const total = open.question_ids.length || DAILY_QUESTIONS
  const done = open.answered
  const left = total - done
  const canEnd = done >= MIN_DAILY_ANSWERS
  const [ending, setEnding] = useState(false)
  const [endError, setEndError] = useState(null)
  const end = async () => {
    setEnding(true)
    setEndError(null)
    try {
      await completeSession(open.id)
      onEnded()
    } catch (err) {
      setEndError(err)
      setEnding(false)
    }
  }
  return (
    <>
      <StatTiles streak={streak} days={days} />
      <section className="mt-4 rounded-2xl border-2 border-blue bg-white p-5">
        <p className="text-sm font-semibold text-blue-deep">Paused at {timeOfDay(open.lastAt, tz)}</p>
        <h1 className="mt-1 font-display text-[32px] leading-[1.05] font-black tracking-[-0.02em]">Finish today’s session</h1>
        <p className="mt-2 leading-[1.45]">
          You answered {done} of {total}. Your answers are saved.
          {canEnd
            ? ' You can finish the rest, or end it now and today still counts.'
            : streak > 0
              ? ` Answer ${MIN_DAILY_ANSWERS - done} more to keep your ${streak}-day streak going.`
              : ` Answer ${MIN_DAILY_ANSWERS - done} more to start a streak.`}
        </p>
        <div className="mt-4">
          <Segments total={total} filled={done} label={`${done} of ${total} answered`} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {plural(left, 'question')} left · about {plural(left, 'minute')}
        </p>
        <Link to="/session" className={`${PRIMARY} mt-4`}>
          Pick up at question {done + 1}
        </Link>
        {canEnd && (
          <button type="button" onClick={end} disabled={ending} className={`${SECONDARY} mt-3`}>
            {ending ? 'Saving…' : 'End session and count today'}
          </button>
        )}
        {endError && (
          <p role="alert" className="mt-3 text-[15px] font-semibold text-alarm-deep">
            That didn’t save. Check your connection and try again.
          </p>
        )}
      </section>
      <p className="mt-4 text-center text-sm leading-[1.45] text-muted">
        Today counts once you’ve answered {MIN_DAILY_ANSWERS}. Every answer counts toward your unit progress.
      </p>
      <ProgressSection data={data} focusIds={focus} />
    </>
  )
}

// Board 12
function DoneToday({ data, focus, streak, best, days, strip, tz }) {
  const [showAll, setShowAll] = useState(false)
  const today = data.sessions.filter((s) => s.kind === 'daily' && dayKey(new Date(s.completed_at), tz) === dayKey(new Date(), tz))
  const latest = today[0]
  const moves = unitMoves(data.units, data.history, startOfDay(new Date(), tz)).slice(0, 3)
  return (
    <>
      <p className="font-semibold text-muted">
        {days} {days === 1 ? 'day' : 'days'} until May 7
      </p>
      <h1 className={`${H1_BIG} mt-2`}>
        <span className="bg-marker px-1">Done</span> for today
      </h1>
      <p className="mt-3 text-lg leading-[1.45]">
        {latest && `${latest.num_correct} of ${latest.num_questions} right. `}Come back tomorrow to keep your streak going.
      </p>
      <section className="on-ink mt-6 rounded-2xl bg-ink p-5 text-white">
        <div className="flex items-center gap-3">
          <FlameIcon size={34} className="text-marker" />
          <p>
            <span className="block font-display text-[30px] leading-none font-black tabular-nums">{streak}-day streak</span>
            <span className="text-sm">{streak >= best && streak > 1 ? 'Your longest yet' : streak === 1 ? 'Day one. Nice start.' : `Best so far: ${best} days`}</span>
          </p>
        </div>
        <div className="mt-4">
          <WeekStrip strip={strip} dark />
        </div>
      </section>
      <Link to="/session?again=1" className={`${SECONDARY} mt-4`}>
        Do another round
      </Link>
      <p className="mt-2 text-center text-sm text-muted">Optional. Today already counts.</p>

      {moves.length > 0 && !showAll && (
        <>
          <h2 className={`${H2} mt-7`}>What moved today</h2>
          <ul className={`${CARD} mt-3 list-none divide-y divide-ink/10 rounded-[14px] p-0`}>
            {moves.map((m) => (
              <li key={m.unit.id} className="flex items-center justify-between px-4 py-3">
                <span>
                  <strong>Unit {m.unit.id}</strong> <span className="text-muted">{m.unit.period}</span>
                </span>
                <strong className="tabular-nums">
                  {m.before === null ? 'New' : `${m.before}%`} → {m.after}%
                </strong>
              </li>
            ))}
          </ul>
        </>
      )}
      {showAll ? (
        <ProgressSection data={data} focusIds={focus} />
      ) : (
        <button type="button" onClick={() => setShowAll(true)} className={`${TEXT_LINK} mt-3 w-full cursor-pointer`}>
          See all 9 units
        </button>
      )}
    </>
  )
}

// Board 13
function StreakBroken({ data, focus, ended, best, days, strip }) {
  return (
    <>
      <p className="font-semibold text-muted">
        {days} {days === 1 ? 'day' : 'days'} until May 7
      </p>
      <h1 className={`${H1} mt-2`}>Start a new streak today</h1>
      <p className="mt-3 text-lg leading-[1.45]">
        You missed a day, so your {ended}-day streak ended. Your unit progress is all still here.
      </p>
      <section className={`${CARD} mt-6 px-4 py-4`}>
        <WeekStrip strip={strip} />
        <p className="mt-3 text-sm text-muted">Best streak so far: {plural(best, 'day')}.</p>
      </section>
      <div className="mt-4">
        <TodayCard focus={[]} body={focus.length ? `Focus on Units ${listUnits(focus)}.` : '15 questions across all 9 units.'} />
      </div>
      <ProgressSection data={data} focusIds={focus} />
    </>
  )
}

// Board 14
function ExamPassed({ data, best }) {
  const daily = data.sessions.filter((s) => s.kind === 'daily')
  const improved = biggestImprovement(data.units, data.history)
  const tiles = [
    [daily.length.toLocaleString('en-US'), daily.length === 1 ? 'session' : 'sessions'],
    [data.history.length.toLocaleString('en-US'), 'questions answered'],
    [plural(best, 'day'), 'longest streak'],
    ...(improved ? [[`+${improved.gain}%`, `on Unit ${improved.unit.id} since day one`]] : []),
  ]
  return (
    <>
      <p className="font-semibold text-muted">The APUSH exam was May 7</p>
      <h1 className={`${H1_BIG} mt-2`}>
        You showed up. <span className="bg-marker px-1">Nice work.</span>
      </h1>
      <p className="mt-3 text-lg leading-[1.45]">Scores usually come out in July. Here’s what you put in.</p>
      <section className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 rounded-2xl bg-ink p-5 text-white">
        {tiles.map(([n, label]) => (
          <p key={label}>
            <span className="block font-display text-[36px] leading-none font-black tabular-nums">{n}</span>
            <span className="text-sm">{label}</span>
          </p>
        ))}
      </section>
      <Spacer />
      <Link to="/session" className={`${SECONDARY} mt-8`}>
        Keep practicing anyway
      </Link>
      <Link to="/account" className={`${TEXT_LINK} mt-2 text-muted`}>
        Delete my account and answers
      </Link>
    </>
  )
}

// ---------------------------------------------------------------------------

export default function Home({ syncState }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const { timeZone: tz } = useAuth()

  const load = () => {
    setError(null)
    const since = startOfDay(new Date(), tz).toISOString()
    Promise.all([loadContent(), loadMyHistory()])
      .then(async ([content, history]) => {
        // A session whose final save failed still counts.
        await completeFinishedSessions(history, tz)
        const [sessions, open] = await Promise.all([loadMySessions(), loadOpenSession(since)])
        setData({ ...content, history, sessions, open })
      })
      .catch(setError)
  }
  // Reload once a diagnostic from this browser has been saved.
  useEffect(load, [syncState])

  if (error) return <ErrorScreen error={error} onRetry={load} />
  if (!data || syncState === 'syncing') return <Loading label={syncState === 'syncing' ? 'Saving your diagnostic…' : undefined} />

  const now = new Date()
  const days = completedDays(data.sessions, tz)
  const streak = currentStreak(days, now, tz)
  const best = longestStreak(days)
  const strip = weekStrip(days, now, firstDayOf(days), tz)
  const stats = unitStats(data.units, data.history)
  const focus = data.history.length ? rankUnits(stats).slice(0, WEAK_UNIT_COUNT).map((s) => s.unitId) : []
  const untilExam = daysUntilExam(now, tz)

  // An unfinished session from today with at least one answer can be resumed.
  let open = null
  if (data.open) {
    const mine = data.history.filter((h) => h.session_id === data.open.id)
    if (mine.length && mine.length < (data.open.question_ids.length || DAILY_QUESTIONS)) {
      open = { ...data.open, answered: mine.length, lastAt: new Date(mine[0].answered_at) }
    }
  }

  let screen
  if (examHasPassed(now, tz)) screen = <ExamPassed data={data} best={best} />
  else if (open) screen = <ResumeDay data={data} open={open} streak={streak} days={untilExam} focus={focus} tz={tz} onEnded={load} />
  else if (days.has(dayKey(now, tz))) screen = <DoneToday data={data} focus={focus} streak={streak} best={best} days={untilExam} strip={strip} tz={tz} />
  else if (days.size === 0) screen = <FirstVisit data={data} focus={focus} days={untilExam} />
  else if (brokenStreak(days, now, tz)) {
    screen = <StreakBroken data={data} focus={focus} ended={brokenStreak(days, now, tz)} best={best} days={untilExam} strip={strip} />
  } else screen = <NormalDay data={data} focus={focus} streak={streak} days={untilExam} strip={strip} />

  return (
    <Page>
      {syncState === 'error' && (
        <p role="alert" className="mb-4 rounded-xl bg-alarm-soft px-4 py-3 text-[15px] font-semibold text-alarm-deep">
          We couldn’t save the diagnostic from this phone. Your sessions still work.
        </p>
      )}
      {syncState === 'limit' && (
        <p role="status" className="mb-4 rounded-xl bg-white px-4 py-3 text-[15px] font-semibold">
          You’ve reached today’s session limit. Your diagnostic is safe on this phone and moves to your account when you come back tomorrow.
        </p>
      )}
      {screen}
    </Page>
  )
}
