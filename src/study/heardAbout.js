// The one-tap "Where did you hear about Cramless?" question, shown once per
// device under the answer to question 1. The answer goes to PostHog only.
// This browser keeps just the fact that it was asked, never the answer.
import { markHeardAboutAsked, wasHeardAboutAsked } from './localDiagnostic.js'

export const HEARD_ABOUT_OPTIONS = ['TikTok', 'Instagram', 'Google', 'Friend or classmate', 'Teacher', 'Other']
export const HEARD_ABOUT_SKIPPED = 'skipped'

// True when the question should show now, and marks it as asked. Only after
// question 1. If this browser can't remember it was asked (storage blocked),
// it is not asked at all, so nobody gets it twice.
export const claimHeardAbout = (questionIndex) => {
  if (questionIndex !== 0 || wasHeardAboutAsked()) return false
  return markHeardAboutAsked()
}
