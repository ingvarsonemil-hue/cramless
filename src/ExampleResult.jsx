// An example diagnostic result for the landing page, laid out like the real
// one: a score, the weak units to start with ("Missed X of Y", as on the
// results screen), and the units that came out right. The diagnostic gives
// most units one question, so each bar has one segment per question rather
// than a percentage the real result can't back up.

import { useId } from 'react'
import units from '../content/units.js'
import { CheckIcon } from './study/icons.jsx'

// 10 questions: Unit 3 got two, every other unit one. 6 right, 4 missed.
const EXAMPLE = { 3: [false, false], 5: [false], 7: [false] }
const WEAK = [3, 5, 7]

const byId = new Map(units.map((u) => [u.id, u]))
const weakUnits = WEAK.map((id) => ({ ...byId.get(id), answers: EXAMPLE[id] }))
const solidUnits = units.filter((u) => !WEAK.includes(u.id))
const total = Object.values(EXAMPLE).flat().length + solidUnits.length
const missed = Object.values(EXAMPLE).flat().filter((right) => !right).length
const correct = total - missed

function Segments({ answers }) {
  return (
    <span aria-hidden="true" className="flex w-16 gap-1">
      {answers.map((right, i) => (
        <span key={i} className={`h-2 flex-1 rounded-full ${right ? 'bg-blue' : 'bg-alarm'}`} />
      ))}
    </span>
  )
}

export default function ExampleResult() {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="rounded-2xl border-[1.5px] border-ink/15 bg-white p-4 sm:p-6">
      <p className="text-sm font-semibold text-muted">Example result</p>
      <h2 id={headingId} className="mt-1 font-display text-2xl leading-tight font-black tracking-[-0.02em]">
        <span className="tabular-nums">
          {correct} of {total}
        </span>{' '}
        <span className="block sm:inline">
          <span className="hidden sm:inline">· </span>
          {WEAK.length} weak units to focus on
        </span>
      </h2>

      <div className="mt-5 grid gap-6 lg:grid-cols-[3fr_2fr] lg:gap-8">
        <div>
          <h3 className="font-semibold">Start here</h3>
          <p className="text-sm text-muted">The units you missed. Daily practice starts with these.</p>
          <ol className="mt-3 grid list-none gap-2 p-0">
            {weakUnits.map((u, i) => {
              const wrong = u.answers.filter((right) => !right).length
              return (
                <li key={u.id} className="flex items-center gap-3 rounded-xl bg-alarm-soft px-3 py-3">
                  <span className="w-5 shrink-0 font-display text-[26px] leading-none font-black text-alarm-text">
                    <span className="sr-only">Number </span>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block">
                      Unit {u.id} · <span className="tabular-nums">{u.period}</span>
                    </strong>
                    <span className="block text-sm text-ink/75">{u.examWeight} of exam</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <Segments answers={u.answers} />
                    <span className="text-sm font-semibold text-alarm-deep tabular-nums">
                      Missed {wrong} of {u.answers.length}
                    </span>
                  </span>
                </li>
              )
            })}
          </ol>
        </div>

        <div>
          <h3 className="font-semibold">Solid for now</h3>
          <p className="text-sm text-muted">Right on the diagnostic. You’ll still review them.</p>
          <ul className="mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-2">
            {solidUnits.map((u) => (
              <li key={u.id} className="flex items-center gap-2 rounded-lg bg-blue-soft px-3 py-2">
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm">Unit {u.id}</strong>
                  <span className="block text-xs text-ink/75 tabular-nums">{u.period}</span>
                </span>
                <span className="shrink-0 text-blue-deep">
                  <CheckIcon size={16} />
                  <span className="sr-only">1 of 1 right</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
