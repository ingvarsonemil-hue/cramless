// One button system for the landing page and the diagnostic results: navy.
// The main action is solid navy, a second action is navy outline, and on a
// navy panel the main action turns white. Blue is kept for links and focus.
const BASE =
  'press inline-flex cursor-pointer items-center justify-center rounded-[10px] font-semibold no-underline'

export const BUTTON_NAVY = `${BASE} bg-ink text-white hover:bg-ink/85 active:bg-ink/85`
export const BUTTON_OUTLINE = `${BASE} border-[1.5px] border-ink bg-white text-ink hover:bg-page active:bg-page`
export const BUTTON_ON_NAVY = `${BASE} bg-white text-ink hover:bg-white/90 active:bg-white/90`
