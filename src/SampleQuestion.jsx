// One real APUSH question on the landing page, so a visitor can try the
// diagnostic's format before starting it. Static: no network calls, and no
// answer leaves the browser. Looks like the study app's question screen
// (Stimulus and Choice in src/study/Quiz.jsx), sized for a card.

import { useEffect, useId, useRef, useState } from 'react'
import units from '../content/units.js'
import { BUTTON_OUTLINE } from './buttons.js'
import { CheckIcon, CloseIcon } from './study/icons.jsx'
import { SAMPLE_QUESTION, SAMPLE_UNIT_ID } from './sampleQuestion.js'

const LETTERS = ['A', 'B', 'C', 'D']
const UNIT = units.find((u) => u.id === SAMPLE_UNIT_ID)

function Choice({ letter, text, state, onClick, disabled }) {
  // state: idle | right | right-mine | wrong-mine | other, as in Quiz.jsx.
  const tone = {
    idle: 'border-[1.5px] border-ink/30 bg-white hover:border-ink',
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
      aria-pressed={state === 'right-mine' || state === 'wrong-mine'}
      className={`press flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[10px] px-4 py-3.5 text-left leading-snug text-ink disabled:cursor-default ${tone}`}
    >
      <span className="flex min-w-0 flex-1 items-baseline gap-3">
        <strong className="w-4 shrink-0">{letter}</strong>
        <span className="min-w-0 flex-1">{text}</span>
      </span>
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

export default function SampleQuestion({ diagnostic }) {
  const q = SAMPLE_QUESTION
  const [chosen, setChosen] = useState(null)
  const feedbackRef = useRef(null)
  const headingId = useId()
  const promptId = useId()
  const answered = chosen !== null
  const correct = chosen === q.answerIndex

  useEffect(() => {
    if (!answered) return
    const el = feedbackRef.current
    if (!el) return
    // Keep keyboard and screen reader users with the result, and bring it on
    // screen without yanking the page.
    el.focus({ preventScroll: true })
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [answered])

  const stateFor = (i) => {
    if (!answered) return 'idle'
    if (i === q.answerIndex) return chosen === i ? 'right-mine' : 'right'
    return chosen === i ? 'wrong-mine' : 'other'
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="font-display text-3xl leading-tight font-black tracking-[-0.03em] lg:text-4xl">
        Try one real APUSH question
      </h2>
      <p className="mt-2 text-muted">
        From Unit {UNIT.id}, {UNIT.period}. Worth {UNIT.examWeight} of the exam.
      </p>

      <div className="mt-6 lg:mt-8 lg:grid lg:grid-cols-2 lg:gap-12">
        <figure className="m-0 self-start rounded-xl bg-page p-4 lg:p-6">
          <figcaption className="text-sm leading-snug font-semibold text-muted">{q.stimulus.intro}</figcaption>
          <blockquote className="m-0 mt-3 leading-[1.55] lg:text-lg">{q.stimulus.body}</blockquote>
          <p className="mt-3 text-xs text-muted">Source: {q.stimulus.citation}</p>
        </figure>

        <div className="mt-6 lg:mt-0">
          <p id={promptId} className="text-[19px] leading-[1.4] font-semibold">
            {q.prompt}
          </p>
          <ul aria-labelledby={promptId} className="mt-4 grid list-none gap-3 p-0">
            {q.choices.map((text, i) => (
              <li key={text}>
                <Choice
                  letter={LETTERS[i]}
                  text={text}
                  state={stateFor(i)}
                  onClick={() => setChosen(i)}
                  disabled={answered}
                />
              </li>
            ))}
          </ul>

          <div role="status">
            {answered && (
              <div
                ref={feedbackRef}
                tabIndex={-1}
                className="mt-5 border-t border-ink/15 pt-4 outline-none transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-1 starting:opacity-0 motion-reduce:transition-none"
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
                <p className="mt-2 leading-normal">{q.explanation}</p>
                <a href={diagnostic} className={`${BUTTON_OUTLINE} mt-4 min-h-12 w-full px-5 sm:w-auto`}>
                  Take the full 10-question diagnostic
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
