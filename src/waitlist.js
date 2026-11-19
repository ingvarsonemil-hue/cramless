const JOINED_KEY = 'waitlist_joined'

export const getSource = () =>
  new URLSearchParams(window.location.search).get('src')?.trim() || 'direct'

// Storage can throw in private windows and in-app browsers.
export const hasJoined = () => {
  try {
    return localStorage.getItem(JOINED_KEY) === '1'
  } catch {
    return false
  }
}

export const markJoined = () => {
  try {
    localStorage.setItem(JOINED_KEY, '1')
  } catch {
    // The signup still went through, so carry on.
  }
}

export const submitWaitlist = async ({ email, examDate, subject }) => {
  const body = new URLSearchParams({
    'form-name': 'waitlist',
    email,
    exam_date: examDate,
    subject,
    source: getSource(),
  })
  const response = await fetch('/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
  if (!response.ok) throw new Error(`Waitlist request failed: ${response.status}`)
}
