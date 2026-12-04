// The APUSH course as one line, 1491 to today: the 9 units in order, with the
// weak ones marked in yellow highlighter. Used on the landing page (an example
// result) and on the diagnostic results (the student's own weak units).
//
// It reads its own width, not the screen's: across in a wide box, down in a
// narrow one, so a 375px phone gets a readable vertical list.

import { useId, useState } from 'react'

// The 9 periods, as in supabase/seed.sql. The landing page can't load them
// from Supabase, and they only change when the College Board changes the course.
export const COURSE_UNITS = [
  { id: 1, period: '1491–1607' },
  { id: 2, period: '1607–1754' },
  { id: 3, period: '1754–1800' },
  { id: 4, period: '1800–1848' },
  { id: 5, period: '1844–1877' },
  { id: 6, period: '1865–1898' },
  { id: 7, period: '1890–1945' },
  { id: 8, period: '1945–1980' },
  { id: 9, period: '1980–present' },
]

const splitPeriod = (period) => {
  const [from, to] = period.split('–')
  return { from, to }
}

// `collapsible`: in a narrow box, show only the marked units at first, with a
// toggle for all 9, so what comes after the timeline isn't pushed off a phone.
// A wide box always shows all 9 across.
export default function Timeline({ units = COURSE_UNITS, marked = [], label, collapsible = false, className = '' }) {
  const rank = new Map(marked.map((id, i) => [id, i + 1]))
  const [showAll, setShowAll] = useState(false)
  const listId = useId()
  const canCollapse = collapsible && marked.length > 0 && marked.length < units.length
  const collapsed = canCollapse && !showAll
  return (
    <div className={`@container ${className}`}>
      <ol id={listId} aria-label={label} className="grid list-none p-0 @2xl:grid-cols-9">
        {units.map((unit, i) => {
          const order = rank.get(unit.id)
          const isMarked = Boolean(order)
          const { from, to } = splitPeriod(unit.period)
          const first = i === 0
          const last = i === units.length - 1
          const hidden = collapsed && !isMarked
          return (
            <li
              key={unit.id}
              className={`relative items-center gap-3 @2xl:flex @2xl:flex-col @2xl:items-stretch @2xl:gap-0 ${hidden ? 'hidden' : 'flex'}`}
            >
              {/* The rail: down the left side when narrow, across the top when wide. */}
              <span aria-hidden="true" className="relative flex w-4 shrink-0 self-stretch justify-center @2xl:h-4 @2xl:w-auto @2xl:items-center">
                <span
                  className={`absolute left-1/2 w-0.5 -translate-x-1/2 bg-ink/25 @2xl:inset-x-0 @2xl:top-1/2 @2xl:left-0 @2xl:h-0.5 @2xl:w-auto @2xl:translate-x-0 @2xl:-translate-y-1/2 ${
                    first ? 'top-1/2 bottom-0 @2xl:left-1/2' : last ? 'top-0 bottom-1/2 @2xl:right-1/2' : 'inset-y-0'
                  }`}
                />
                <span
                  className={`relative my-auto size-3 rounded-full border-2 @2xl:my-0 ${
                    isMarked ? 'border-ink bg-marker' : 'border-ink/40 bg-page'
                  }`}
                />
              </span>
              <span
                className={`my-1 flex min-h-10 flex-1 items-center gap-2 rounded-lg px-3 @2xl:mx-0.5 @2xl:mt-3 @2xl:mb-0 @2xl:min-h-0 @2xl:flex-col @2xl:items-center @2xl:gap-1 @2xl:px-1 @2xl:py-2.5 @2xl:text-center ${
                  isMarked ? 'bg-marker' : ''
                }`}
              >
                <span className="font-semibold whitespace-nowrap">Unit {unit.id}</span>
                <span className={`text-sm tabular-nums ${isMarked ? 'text-ink' : 'text-muted'}`}>
                  {/* One line in a row, two short lines in a column. */}
                  <span className="@2xl:block">{from}</span>
                  <span className="@2xl:block">–{to}</span>
                </span>
                {isMarked && (
                  <span className="ml-auto font-display text-lg leading-none font-black tabular-nums @2xl:ml-0 @2xl:mt-1">
                    <span className="sr-only">Weak unit number </span>
                    {order}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
      {canCollapse && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          aria-controls={listId}
          className="mt-1 ml-7 min-h-12 cursor-pointer border-0 bg-transparent px-0 font-semibold text-ink underline underline-offset-4 hover:text-blue @2xl:hidden"
        >
          {showAll ? 'Show fewer' : `Show all ${units.length} units`}
        </button>
      )}
    </div>
  )
}
