import { APP_NAME, CONTACT_EMAIL, TAGLINE } from './config.js'
import { BUTTON_NAVY, BUTTON_ON_NAVY, BUTTON_OUTLINE } from './buttons.js'
import { withAid } from './analytics.js'
import { withSource } from './source.js'
import { withStartNow } from './startNow.js'
import ExampleResult from './ExampleResult.jsx'
import SampleQuestion from './SampleQuestion.jsx'

const STEPS = [
  ['Take the diagnostic', 'It covers all 9 units and shows you which ones to practice first.'],
  ['Practice 15 minutes a day', '15 questions a day, 9 of them from your 3 weakest units. Not the whole textbook again.'],
  ['Use it before any test', 'For your next unit test, your semester final, and the AP exam in May.'],
]

const QUESTIONS = [
  [
    'Do I need an account?',
    'Not for the diagnostic. To save your results and get a daily plan, make a free account with just your email.',
  ],
  [
    'What do you do with my email?',
    'We use it to send your login codes, and for nothing else. Delete your account any time, and your email and answers are deleted from our database.',
  ],
  [
    'Who built this, and why is it free?',
    'Built by Emil, a solo student builder. Cramless is free with no ads or catch while I improve it with APUSH students before May 7.',
  ],
]

const CONTAINER = 'mx-auto w-full max-w-5xl px-4 sm:px-6'
const H2 = 'font-display text-3xl font-black tracking-[-0.03em] lg:text-4xl'

// The words in the headline that get the highlighter.
const MARKED = 'weak APUSH units'
const [BEFORE_MARK, AFTER_MARK] = TAGLINE.split(MARKED)

// Space on the lined paper, in whole lines (see .lined in index.css).
const LINES_1 = 'mt-(--rule)'
const LINES_2 = 'leading-[calc(var(--rule)*2)]'
const NOTES = `${CONTAINER} grid py-[calc(var(--rule)*2)] lg:grid-cols-[1fr_2fr] lg:gap-x-12 lg:py-[calc(var(--rule)*3)]`

export default function App({ aid = null }) {
  // Keeps ?src= (for example ?src=tiktok) so we know where students came from,
  // and the anonymous stats ID so the funnel stays connected (see analytics.js).
  // ?start=1 opens question 1 instead of the intro (see startNow.js).
  const diagnostic = withStartNow(withAid(withSource('/diagnostic'), aid))

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-ink/20 bg-page">
        <div className={`${CONTAINER} flex min-h-14 lg:min-h-16 items-center justify-between gap-4`}>
          <span className="font-display text-2xl font-black">{APP_NAME}</span>
          <a href={diagnostic} className={`${BUTTON_OUTLINE} min-h-11 px-4`}>
            Free diagnostic
          </a>
        </div>
      </header>

      <main>
        <div className="lined">
          <div
            className={`${CONTAINER} pb-[calc(var(--rule)*2)] lg:grid lg:grid-cols-[1fr_27.5rem] lg:gap-x-12 lg:py-[calc(var(--rule)*3)]`}
          >
            <div>
              <h1 className={`${LINES_2} relative top-1.5 font-display text-[2.5rem] font-black tracking-[-0.03em] text-balance lg:text-[3.375rem]`}>
                {AFTER_MARK === undefined ? (
                  TAGLINE
                ) : (
                  <>
                    {BEFORE_MARK}
                    <span className="highlight">{MARKED}</span>
                    {AFTER_MARK}
                  </>
                )}
              </h1>
              <p className="mt-(--rule) lg:text-lg lg:leading-(--rule)">
                10 questions show which units to practice. Then do 15 minutes a day until the exam.
              </p>
              <a href={diagnostic} className={`${BUTTON_NAVY} mt-[calc(var(--rule)-4px)] mb-1 h-[calc(var(--rule)*2)] w-full px-5 sm:w-auto`}>
                Take the free diagnostic
              </a>
              <p className="text-sm leading-(--rule) text-muted">About 10 minutes, no login</p>
              <p className="text-sm leading-(--rule) text-muted">Free. No payment details, no subscription.</p>
            </div>
            <ExampleResult className={`${LINES_1} lg:mt-0`} />
          </div>
        </div>

        <div className="border-y border-ink/15 bg-white">
          <div className={`${CONTAINER} py-12 lg:py-20`}>
            <SampleQuestion diagnostic={diagnostic} />
          </div>
        </div>

        <div className="lined">
          <section className={NOTES}>
            <div>
              <h2 className={`${H2} ${LINES_2} relative top-2`}>How it works</h2>
              <p>135 source-based practice questions across all 9 units of the College Board APUSH course.</p>
            </div>
            <ol className={`${LINES_1} grid gap-(--rule) lg:text-lg lg:leading-(--rule)`}>
              {STEPS.map(([title, line]) => (
                <li key={title}>
                  <p className="font-semibold">{title}</p>
                  <p className="text-muted">{line}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className={`${NOTES} pt-0 lg:pt-0`}>
            <h2 className={`${H2} ${LINES_2} relative top-2`}>Before you start</h2>
            <dl className={`${LINES_1} grid gap-(--rule)`}>
              {QUESTIONS.map(([question, answer]) => (
                <div key={question}>
                  <dt className="font-semibold">{question}</dt>
                  <dd className="text-muted">{answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="on-ink bg-ink text-white">
          <div className={`${CONTAINER} flex flex-col gap-6 py-12 sm:flex-row sm:items-center sm:justify-between`}>
            <h2 className={`${H2} leading-tight`}>See where you stand</h2>
            <a href={diagnostic} className={`${BUTTON_ON_NAVY} h-13 w-full px-5 sm:w-auto`}>
              Take the free diagnostic
            </a>
          </div>
        </section>
      </main>

      <div className="bg-page">
        <footer className={`${CONTAINER} flex flex-wrap items-center gap-x-6 gap-y-1 py-6 text-sm text-muted`}>
          <span className="inline-flex min-h-11 items-center sm:min-h-0">
            {APP_NAME} {new Date().getFullYear()}
          </span>
          <a href="/privacy.html" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink sm:min-h-0">
            Privacy
          </a>
          <a href="/terms.html" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink sm:min-h-0">
            Terms
          </a>
          {CONTACT_EMAIL && (
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink sm:min-h-0"
            >
              {CONTACT_EMAIL}
            </a>
          )}
          <span className="inline-flex min-h-11 items-center sm:min-h-0">Not affiliated with College Board or AP.</span>
        </footer>
      </div>
    </>
  )
}
