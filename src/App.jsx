import { useState } from 'react'
import { APP_NAME, CONTACT_EMAIL, TAGLINE } from './config.js'
import WaitlistForm from './WaitlistForm.jsx'
import { hasJoined, markJoined } from './waitlist.js'

const STEPS = [
  ['Find your weak units', 'A short, free diagnostic across the APUSH units shows where you’d lose points.'],
  ['Practice 15 minutes a day', 'Short daily sessions on those units, not the whole textbook again.'],
  ['Show up ready', 'For your next unit test, your semester final, and the AP exam in May.'],
]

const QUESTIONS = [
  [
    'When can I use it?',
    'Cramless is still being built. Spots open in order of exam date, soonest first, and we email you when yours does.',
  ],
  [
    'What do you do with my email?',
    'We use it to tell you your spot is open, and for nothing else. Ask and we delete it.',
  ],
  ['Does joining cost anything?', 'No. Joining the waitlist is free and you do not need an account.'],
]

const CONTAINER = 'mx-auto w-full max-w-5xl px-4 sm:px-6'
const H2 = 'font-display text-4xl font-black tracking-[-0.03em]'

export default function App() {
  const [joined, setJoined] = useState(hasJoined)

  const handleJoined = ({ persist }) => {
    if (persist) markJoined()
    setJoined(true)
  }

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-ink/20 bg-page">
        <div className={`${CONTAINER} flex min-h-[4.5rem] items-center justify-between gap-4`}>
          <span className="font-display text-2xl font-black">{APP_NAME}</span>
          {!joined && (
            <a
              href="#waitlist"
              className="press inline-flex min-h-11 items-center rounded-full bg-blue px-4 font-bold text-white hover:bg-blue-deep active:bg-blue-deep"
            >
              Join waitlist
            </a>
          )}
        </div>
      </header>

      <main>
        <div className={`${CONTAINER} pb-14`}>
          <section className="pt-6 lg:pt-10">
            <h1 className="font-display text-[clamp(2.5rem,9vw,4rem)] leading-[1.05] font-black tracking-[-0.03em] text-balance">
              {TAGLINE}
            </h1>
            <p className="mt-3 max-w-2xl text-lg">
              We’re building Cramless for AP US History students. A short free diagnostic finds your weak units,
              then 15-minute daily sessions work on them. It isn’t live yet.
            </p>
            <div className="mt-6 max-w-2xl">
              <a
                href="/diagnostic"
                className="press inline-flex h-13 w-full items-center justify-center rounded-[10px] bg-ink px-5 font-bold text-white hover:bg-ink/85 sm:w-auto"
              >
                Take the free diagnostic
              </a>
              <p className="mt-2 text-sm text-muted">10 questions. No login. See your weakest units.</p>
            </div>
            <div className="mt-8 max-w-2xl">
              <WaitlistForm buttonLabel="Join the waitlist" joined={joined} onJoined={handleJoined} />
            </div>
          </section>

          <section className="mt-14">
            <h2 className={H2}>What we’re building</h2>
            <ol className="mt-5 grid gap-4 lg:grid-cols-3 lg:gap-8">
              {STEPS.map(([title, line]) => (
                <li key={title}>
                  <p className="font-bold">{title}</p>
                  <p className="text-muted">{line}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-14">
            <h2 className={H2}>Before you join</h2>
            <dl className="mt-5 max-w-2xl divide-y divide-ink/20 border-y border-ink/20">
              {QUESTIONS.map(([question, answer]) => (
                <div key={question} className="py-4">
                  <dt className="font-bold">{question}</dt>
                  <dd className="mt-1 text-muted">{answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section id="waitlist" className="on-ink scroll-mt-[4.5rem] bg-ink text-white">
          <div className={`${CONTAINER} py-14`}>
            <div className="max-w-2xl">
              <h2 className={H2}>Join the APUSH waitlist</h2>
              <p className="mt-3 mb-6 text-lg">
                Cramless isn’t live yet. Join with the date of your next APUSH test, whether that’s a unit test, your
                final, or the AP exam. We’ll email you when your spot opens.
              </p>
              <WaitlistForm
                buttonLabel="Join the waitlist"
                withSubject
                dark
                joined={joined}
                onJoined={handleJoined}
              />
            </div>
          </div>
        </section>
      </main>

      <footer className={`${CONTAINER} flex flex-wrap gap-x-6 gap-y-1 py-6 text-sm text-muted`}>
        <span>
          {APP_NAME} {new Date().getFullYear()}
        </span>
        <a href="/privacy.html" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink sm:min-h-0">
          Privacy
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
