// The admin functions raise exactly this when the caller isn't an admin.
// Other errors share the Postgres code 42501 ("permission denied for
// function …", "… for table users") but mean the setup is wrong, so they
// must be shown, not hidden behind the 404.
export const isNotAdmin = (error) => error?.code === '42501' && error?.message === 'Not authorized'

// Raised by the limit_daily_sessions trigger when an account has started
// DAILY_SESSION_LIMIT sessions in the last 24 hours.
export const isSessionLimit = (error) => error?.code === 'P0001' && error?.message === 'Daily session limit reached'
