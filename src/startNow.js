// Skipping the diagnostic's intro screen from the landing page. The landing
// page already says what the intro says, so its links carry ?start=1 and
// /diagnostic opens on question 1. The mark is taken out of the address bar
// right away, like ?aid=, so a reload, a bookmark or a shared link opens the
// intro as usual.
const PARAM = 'start'

// Adds ?start=1 to a link, keeping anything already there (?src=, ?aid=).
export const withStartNow = (path) => {
  const [base, query = ''] = path.split('?')
  const params = new URLSearchParams(query)
  params.set(PARAM, '1')
  return `${base}?${params}`
}

export const hasStartNow = (search) => new URLSearchParams(search).get(PARAM) === '1'

// The address bar without ?start=, for history.replaceState.
export const withoutStartNow = ({ pathname, search, hash }) => {
  const params = new URLSearchParams(search)
  params.delete(PARAM)
  const query = params.toString()
  return `${pathname}${query ? `?${query}` : ''}${hash}`
}

let startNow = false

// Once per page load, before the study app draws.
export const captureStartNow = () => {
  if (!hasStartNow(window.location.search)) return
  startNow = window.location.pathname.replace(/\/+$/, '') === '/diagnostic'
  window.history.replaceState(window.history.state, '', withoutStartNow(window.location))
}

export const isStartNow = () => startNow

// Good for one opening only: coming back to /diagnostic later shows the intro.
export const clearStartNow = () => {
  startNow = false
}

// Which screen /diagnostic opens on. Saved answers always win, so a student
// halfway through never loses them by tapping the landing page button.
export const firstStage = ({ hasProgress, startNow }) => {
  if (hasProgress) return 'resume'
  return startNow ? 'starting' : 'intro'
}
