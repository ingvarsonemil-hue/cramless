import { BUTTON_NAVY } from './buttons.js'

// Shown by the error boundary in main.jsx when a screen crashes. It stands on
// its own (no study-app header or login state), because whatever crashed may
// be the thing those need.
export default function ErrorScreen() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-xl flex-col justify-center px-4 py-12">
      <h1 className="font-display text-[40px] leading-[1.04] font-black tracking-[-0.03em]">Something went wrong</h1>
      <p className="mt-3 text-lg leading-[1.45]">Reload the page to try again.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={`${BUTTON_NAVY} mt-8 min-h-[52px] w-full px-6 text-base sm:w-auto sm:self-start`}
      >
        Reload the page
      </button>
    </main>
  )
}
