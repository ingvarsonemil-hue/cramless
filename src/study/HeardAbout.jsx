import { useEffect, useRef } from 'react'
import { HEARD_ABOUT_OPTIONS, HEARD_ABOUT_SKIPPED } from './heardAbout.js'

// One tap, or none: "Next question" above it always works. After a tap the
// options stay in the layout, hidden, so the button above never moves.
export default function HeardAbout({ answer, onAnswer }) {
  const open = answer === 'open'
  const doneRef = useRef(null)

  // The tapped option is gone, so keep keyboard and screen reader users here.
  useEffect(() => {
    if (!open) doneRef.current?.focus({ preventScroll: true })
  }, [open])

  return (
    // The panel around this is a live region; the options are not news.
    <div aria-live="off" className="mt-4 grid border-t border-ink/15 pt-3">
      <div role="group" aria-labelledby="heard-about" className={`col-start-1 row-start-1 ${open ? '' : 'invisible'}`}>
        <div className="flex items-center justify-between gap-3">
          <p id="heard-about" className="text-[15px] font-semibold">
            Where did you hear about Cramless?
          </p>
          <button
            type="button"
            onClick={() => onAnswer(HEARD_ABOUT_SKIPPED)}
            className="-mr-3 min-h-11 shrink-0 cursor-pointer px-3 text-[15px] font-semibold text-muted underline underline-offset-4 hover:text-ink"
          >
            Skip
          </button>
        </div>
        <div className="mt-1 flex flex-wrap gap-2">
          {HEARD_ABOUT_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onAnswer(option)}
              className="press min-h-11 cursor-pointer rounded-full border-[1.5px] border-ink/30 bg-white px-3.5 text-[15px] font-semibold text-ink hover:border-ink"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      {!open && (
        <p
          ref={doneRef}
          tabIndex={-1}
          className="col-start-1 row-start-1 place-self-center text-[15px] font-semibold outline-none transition-opacity duration-200 starting:opacity-0"
        >
          {answer === HEARD_ABOUT_SKIPPED ? 'Skipped' : 'Thanks'}
        </p>
      )}
    </div>
  )
}
