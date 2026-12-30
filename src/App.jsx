import { APP_NAME, CONTACT_EMAIL, TAGLINE } from './config.js'
import { BUTTON_NAVY, BUTTON_ON_NAVY, BUTTON_OUTLINE } from './buttons.js'
import { withAid } from './analytics.js'
import { withSource } from './source.js'
import { withStartNow } from './startNow.js'
import ExampleResult from './ExampleResult.jsx'
import SampleQuestion from './SampleQuestion.jsx'

const STEPS = [
  ['Take the diagnostic', '10 questions across all 9 units. You’ll see which ones to practice first.'],
  ['Practice 15 minutes a day', '15 questions a day, 9 of them from your 3 weakest units. Not the whole textbook again.'],
  ['Show up ready', 'For your next unit test, your semester final, and the AP exam in May.'],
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
const H2 = 'font-display text-4xl font-black tracking-[-0.03em]'

export default function App({ aid = null }) {
  // Keeps ?src= (for example ?src=tiktok) so we know where students came from,
  // and the anonymous stats ID so the funnel stays connected (see analytics.js).
  // ?start=1 opens question 1 instead of the intro (see startNow.js).
  const diagnostic = withStartNow(withAid(withSource('/diagnostic'), aid))

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-ink/20 bg-page">
        <div className={`${CONTAINER} flex min-h-[4.5rem] items-center justify-between gap-4`}>
          <span className="font-display text-2xl font-black">{APP_NAME}</span>
          <a href={diagnostic} className={`${BUTTON_OUTLINE} min-h-11 px-4`}>
            Free diagnostic
          </a>
        </div>
      </header>

      <main>
        <div className={`${CONTAINER} pb-14`}>
          <section className="pt-6 lg:pt-10">
            <h1 className="font-display text-[clamp(2.5rem,9vw,4rem)] leading-[1.05] font-black tracking-[-0.03em] text-balance">
              {TAGLINE}
            </h1>
            <p className="mt-3 max-w-2xl text-lg">
              A free 10-question diagnostic finds your weakest of the 9 units. Then you practice those 15 minutes a day
              until the exam.
            </p>
            <div className="mt-6 max-w-2xl">
              <a href={diagnostic} className={`${BUTTON_NAVY} h-13 w-full px-5 sm:w-auto`}>
                Take the free diagnostic
              </a>
              <p className="mt-2 text-sm text-muted">10 questions · about 10 minutes · no login</p>
              <p className="mt-1 text-sm text-muted">Free. No payment details, no subscription.</p>
            </div>
            <div className="mt-10 grid gap-6">
              <SampleQuestion diagnostic={diagnostic} />
              <ExampleResult />
            </div>
          </section>

          <section className="mt-14">
            <h2 className={H2}>How it works</h2>
            <p className="mt-3 max-w-2xl text-lg">
              135 source-based practice questions across all 9 units of the College Board APUSH course.
            </p>
            <ol className="mt-5 grid gap-4 lg:grid-cols-3 lg:gap-8">
              {STEPS.map(([title, line]) => (
                <li key={title}>
                  <p className="font-semibold">{title}</p>
                  <p className="text-muted">{line}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-14">
            <h2 className={H2}>Questions</h2>
            <dl className="mt-5 max-w-2xl divide-y divide-ink/20 border-y border-ink/20">
              {QUESTIONS.map(([question, answer]) => (
                <div key={question} className="py-4">
                  <dt className="font-semibold">{question}</dt>
                  <dd className="mt-1 text-muted">{answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="on-ink bg-ink text-white">
          <div className={`${CONTAINER} py-14`}>
            <div className="max-w-2xl">
              <h2 className={H2}>See where you stand</h2>
              <p className="mt-3 mb-6 text-lg">10 questions, about 10 minutes, no login. Then practice what you missed.</p>
              <a href={diagnostic} className={`${BUTTON_ON_NAVY} h-13 w-full px-5 sm:w-auto`}>
                Take the free diagnostic
              </a>
            </div>
          </div>
        </section>
      </main>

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
    </>
  )
}
