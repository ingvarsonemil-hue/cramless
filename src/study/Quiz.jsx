import { useEffect, useMemo, useRef, useState } from 'react'
import { choiceOrder } from './plan.js'
import { ErrorNote, PRIMARY } from './ui.jsx'

const LETTERS = ['A', 'B', 'C', 'D']

function Stimulus({ stimulus }) {
  if (!stimulus) return null
  return (
    <figure className="rounded-xl border-[1.5px] border-ink/20 bg-white p-4">
      {stimulus.intro && <figcaption className="mb-2 text-sm font-semibold text-muted">{stimulus.intro}</figcaption>}
      <blockquote className="whitespace-pre-line">{stimulus.body}</blockquote>
      <p className="mt-2 text-xs text-muted">Source: {stimulus.citation}</p>
    </figure>
  )
}

// Runs a list of questions one at a time.
// onAnswer(question, chosenIndex) may return a promise; the student only
// moves on once it resolves, so nothing is lost on a bad connection.
export default function Quiz({ questions, onAnswer, onFinish, header }) {
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const results = useRef([])
  const promptRef = useRef(null)

  const question = questions[index]
  const order = useMemo(() => choiceOrder(), [question?.id])
  const isLast = index === questions.length - 1
  const answered = chosen !== null && !saving && !error

  useEffect(() => {
    if (index > 0) promptRef.current?.focus()
  }, [index])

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
    if (isLast) {
      onFinish(results.current)
      return
    }
    setIndex((i) => i + 1)
    setChosen(null)
    window.scrollTo(0, 0)
  }

  const sameSourceAsBefore = index > 0 && questions[index - 1].stimulus_id === question.stimulus_id

  return (
    <div>
      {header}
      <div className="mb-3 flex items-center justify-between gap-3 text-sm font-semibold text-muted">
        <span>
          Question {index + 1} of {questions.length}
        </span>
        <span>Unit {question.unit_id}</span>
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
        <div className="h-full bg-blue" style={{ width: `${(index / questions.length) * 100}%` }} />
      </div>

      {sameSourceAsBefore && <p className="mb-2 text-sm text-muted">Same source as the last question.</p>}
      <Stimulus stimulus={question.stimulus} />

      <h1 ref={promptRef} tabIndex={-1} className="mt-5 text-lg font-bold outline-none">
        {question.prompt}
      </h1>

      <ul className="mt-3 grid gap-2.5">
        {order.map((original, shown) => {
          const isChosen = chosen === original
          const isAnswer = original === question.answer_index
          let tone = 'border-ink/30 bg-white hover:border-ink'
          if (answered && isAnswer) tone = 'border-blue bg-blue/10'
          else if (answered && isChosen) tone = 'border-alarm bg-alarm/10'
          else if (isChosen) tone = 'border-ink bg-white'
          return (
            <li key={original}>
              <button
                type="button"
                onClick={() => submit(original)}
                disabled={(chosen !== null && !error) || saving}
                aria-pressed={isChosen}
                className={`press flex min-h-13 w-full items-start gap-3 rounded-[10px] border-[1.5px] px-3 py-3 text-left disabled:cursor-default ${tone}`}
              >
                <span className="mt-px font-bold">{LETTERS[shown]}</span>
                <span className="min-w-0 flex-1">{question.choices[original]}</span>
                {answered && isAnswer && <span className="font-bold text-blue-deep">Correct</span>}
                {answered && isChosen && !isAnswer && <span className="font-bold">Your answer</span>}
              </button>
            </li>
          )
        })}
      </ul>

      {saving && (
        <p role="status" className="mt-4 text-muted">
          Saving…
        </p>
      )}
      {error && (
        <div className="mt-4">
          <ErrorNote error={new Error('Your answer was not saved. Check your connection and tap an answer again.')} />
        </div>
      )}

      {answered && (
        <div className="mt-5" role="status">
          <p className="text-lg font-bold">
            {chosen === question.answer_index ? (
              <span className="bg-marker px-1 box-decoration-clone">Correct.</span>
            ) : (
              'Not quite.'
            )}
          </p>
          <p className="mt-1">{question.explanation}</p>
          <button type="button" onClick={next} className={`${PRIMARY} mt-5`}>
            {isLast ? 'See results' : 'Next question'}
          </button>
        </div>
      )}
    </div>
  )
}
