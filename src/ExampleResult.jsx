// The landing page's example result: a page of notes with the 9 APUSH units in
// order and the weak ones in yellow highlighter. It marks them the way the real
// results screen does (Timeline.jsx and "Where to start" in
// src/study/Diagnostic.jsx): yellow, numbered 1 to 3, with "Missed X of Y".

import { useId } from 'react'
import units from '../content/units.js'
import { EXAMPLE_RESULT } from './exampleResult.js'
import { CheckIcon } from './study/icons.jsx'

const periods = new Map(units.map((u) => [u.id, u.period]))
const total = EXAMPLE_RESULT.reduce((sum, r) => sum + r.asked, 0)
const correct = total - EXAMPLE_RESULT.reduce((sum, r) => sum + r.missed, 0)

// Every row is one ruled line high, with its rule as the bottom border.
const ROW = 'flex h-6 items-center border-b border-ink/15 pr-3 lg:h-10 lg:pr-5'
const MARGIN = 'w-8 shrink-0 text-center lg:w-12'

export default function ExampleResult({ className = '' }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={`relative border border-ink/20 bg-white ${className}`}>
      {/* The notebook margin. */}
      <span aria-hidden="true" className="absolute inset-y-0 left-8 z-1 w-px bg-alarm/50 lg:left-12" />
      <div className="flex h-12 items-center justify-between border-b border-ink/15 pr-3 pl-11 lg:h-15 lg:pr-5 lg:pl-16">
        <h2 id={headingId} className="font-display text-xl font-black tracking-[-0.02em] lg:text-2xl">
          Example result
        </h2>
        <p className="font-semibold tabular-nums">
          {correct} of {total} right
        </p>
      </div>
      <ol className="list-none p-0 text-[15px] lg:text-base">
        {EXAMPLE_RESULT.map(({ unitId, asked, missed, rank }) => (
          <li key={unitId} className={`${ROW} ${rank ? 'bg-marker' : ''}`}>
            <span className={`${MARGIN} font-display text-lg leading-none font-black lg:text-xl`}>
              {rank && (
                <>
                  <span className="sr-only">Weak unit number </span>
                  {rank}
                </>
              )}
            </span>
            <span className="w-15 shrink-0 pl-3 font-semibold whitespace-nowrap lg:w-20 lg:pl-4">Unit {unitId}</span>
            <span className={`flex-1 pl-3 whitespace-nowrap tabular-nums ${rank ? '' : 'text-muted'}`}>{periods.get(unitId)}</span>
            {missed > 0 ? (
              <span className="font-semibold whitespace-nowrap tabular-nums">
                Missed {missed} of {asked}
              </span>
            ) : (
              <span className="text-muted">
                <CheckIcon size={16} />
                <span className="sr-only">Right</span>
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="py-3 pr-3 pl-11 text-[15px] leading-6 lg:pr-5 lg:pl-16">
        Daily practice starts with the 3 highlighted units.
      </p>
    </section>
  )
}
