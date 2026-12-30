import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, CloseIcon } from './icons.jsx'
import { choiceOrder } from './plan.js'
import { ErrorScreen, isOfflineError, OfflineScreen, PRIMARY } from './ui.jsx'

const LETTERS = ['A', 'B', 'C', 'D']

export function Stimulus({ stimulus }) {
  if (!stimulus) return null
  return (
    <figure className="m-0 rounded-xl border-[1.5px] border-ink/20 bg-white p-4">
      {stimulus.intro && <figcaption className="text-sm leading-snug font-semibold text-muted">{stimulus.intro}</figcaption>}
      <blockquote className="mt-3 leading-[1.55] whitespace-pre-line">{stimulus.body}</blockquote>
      <p className="mt-3 text-xs text-muted">Source: {stimulus.citation}</p>
    </figure>
  )
}

function Choice({ letter, text, state, onClick, disabled }) {
  // state: idle | chosen-pending | right | right-mine | wrong-mine | other
  const tone = {
    idle: 'border-[1.5px] border-ink/30 bg-white hover:border-ink',
    'chosen-pending': 'border-2 border-ink bg-white',
    right: 'border-2 border-blue bg-blue-soft',
    'right-mine': 'border-2 border-blue bg-blue-soft',
    'wrong-mine': 'border-2 border-[#d62d1e] bg-wrong-bg',
    other: 'border-[1.5px] border-ink/25 bg-white',
  }[state]
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={state === 'chosen-pending' || state === 'right-mine' || state === 'wrong-mine'}
      className={`press flex min-h-14 w-full items-center gap-3 rounded-[10px] px-4 py-4 text-left leading-snug text-ink disabled:cursor-default ${tone}`}
    >
      <strong className="w-4 shrink-0 self-start">{letter}</strong>
      <span className="min-w-0 flex-1">{text}</span>
      {(state === 'right' || state === 'right-mine') && (
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-blue-deep">
          <CheckIcon size={18} />
          {state === 'right-mine' ? 'Your answer' : 'Right answer'}
        </span>
      )}
      {state === 'wrong-mine' && (
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-alarm-deep">
          <CloseIcon size={16} />
          Your answer
        </span>
      )}
    </button>
  )
}

// Runs a list of questions one at a time, with feedback after each answer.
//
// onAnswer(question, chosenIndex) may return a promise; the student only
// moves on once it resolves, so nothing is lost on a bad connection.
// renderHeader({ index, total }) draws the top bar.
// onNext(index) runs when the student taps the button under the feedback.
// feedbackExtra(index) may add something small below that button.
// interstitial(question, index) may return a screen to show first (e.g. the
// "you've seen every question in this unit" note), with a continue callback.
export default function Quiz({
  questions,
  startIndex = 0,
  initialResults = [],
  onAnswer,
  onNext,
  onFinish,
  renderHeader,
  unitLine,
  hint,
  finishLabel = 'See results',
  interstitial,
  feedbackExtra,
}) {
  const [index, setIndex] = useState(startIndex)
  const [chosen, setChosen] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [noteDone, setNoteDone] = useState(false)
  const results = useRef([...initialResults])
  const promptRef = useRef(null)
  const nextRef = useRef(null)

  const question = questions[index]
  const order = useMemo(() => choiceOrder(), [question?.id])
  const isLast = index === questions.length - 1
  const answered = chosen !== null && !saving && !error
  const note = !noteDone && interstitial ? interstitial(question, index, () => setNoteDone(true)) : null

  useEffect(() => {
    if (index > startIndex && !note) promptRef.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, noteDone])

  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: true })
  }, [answered])

  const submit = async (choiceIndex) => {
    if (chosen !== null && !error) return
    setChosen(choiceIndex)
    setSaving(true)
    setError(null)
    try {
      await onAnswer?.(question, choiceIndex)
      results.current[index] = { question, chosenIndex: choiceIndex, isCorrect: choiceIndex === question.answer_index }
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  const next = () => {
    onNext?.(index)
    if (isLast) {
      onFinish(results.current.filter(Boolean))
      return
    }
    setIndex((i) => i + 1)
    setChosen(null)
    setNoteDone(false)
    window.scrollTo(0, 0)
  }

  if (error) {
    const retry = () => submit(chosen)
    return isOfflineError(error) ? <OfflineScreen onRetry={retry} unsaved /> : <ErrorScreen error={error} onRetry={retry} />
  }

  const header = renderHeader({ index, total: questions.length })
  if (note) return note

  const stateFor = (original) => {
    if (!answered) return chosen === original ? 'chosen-pending' : 'idle'
    const isAnswer = original === question.answer_index
    if (isAnswer) return chosen === original ? 'right-mine' : 'right'
    return chosen === original ? 'wrong-mine' : 'other'
  }
  const correct = answered && chosen === question.answer_index

  return (
    <div className="flex min-h-svh flex-col">
      {header}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-4 pb-5">
        {unitLine && <p className="mb-3 text-sm font-semibold text-muted">{unitLine(question)}</p>}
        <Stimulus stimulus={question.stimulus} />
        <h1 ref={promptRef} tabIndex={-1} className="mt-5 text-[19px] leading-[1.4] font-semibold outline-none">
          {question.prompt}
        </h1>
        <ul className="mt-4 grid list-none gap-3 p-0">
          {order.map((original, shown) => (
            <li key={original}>
              <Choice
                letter={LETTERS[shown]}
                text={question.choices[original]}
                state={stateFor(original)}
                onClick={() => submit(original)}
                disabled={chosen !== null || saving}
              />
            </li>
          ))}
        </ul>
        {saving && (
          <p role="status" className="mt-4 text-center text-muted">
            Saving…
          </p>
        )}
        {!answered && !saving && hint && <p className="mt-4 text-center text-sm text-muted">{hint}</p>}
      </main>

      {answered && (
        <section
          role="status"
          className="sticky bottom-0 z-10 mx-auto w-full max-w-xl rounded-t-[18px] border-t-[1.5px] border-ink/15 bg-white px-4 pt-5 pb-6 shadow-[0_-8px_24px_rgba(16,26,51,.08)]"
        >
          {correct ? (
            <p className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-blue text-white">
                <CheckIcon size={18} />
              </span>
              <span className="bg-marker px-1 font-display text-[26px] font-black">Correct</span>
            </p>
          ) : (
            <p className="font-display text-[26px] font-black">Not quite</p>
          )}
          <p className="mt-2 leading-normal">{question.explanation}</p>
          <button ref={nextRef} type="button" onClick={next} className={`${PRIMARY} mt-4`}>
            {isLast ? finishLabel : 'Next question'}
          </button>
          {feedbackExtra?.(index)}
        </section>
      )}
    </div>
  )
}
