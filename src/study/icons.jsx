// Inline icons, drawn on a 24px grid. All are decorative (aria-hidden):
// the text next to them carries the meaning.
const Svg = ({ size = 24, children, ...rest }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
)

export const CloseIcon = (p) => (
  <Svg strokeWidth="2.2" {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
)
export const CheckIcon = (p) => (
  <Svg strokeWidth="3" {...p}>
    <path d="M5 12l5 5 9-10" />
  </Svg>
)
export const ClockIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2M9 2h6" />
  </Svg>
)
export const SourcesIcon = (p) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M7 9h10M7 13h10M7 17h6" />
  </Svg>
)
export const UnlockIcon = (p) => (
  <Svg {...p}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 7.5-2" />
  </Svg>
)
export const PersonIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </Svg>
)
export const MailIcon = (p) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </Svg>
)
export const CalendarIcon = (p) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </Svg>
)
export const PhoneIcon = (p) => (
  <Svg {...p}>
    <rect x="7" y="2" width="10" height="20" rx="2" />
    <path d="M11 18h2" />
  </Svg>
)
export const ChevronIcon = (p) => (
  <Svg strokeWidth="2.2" {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
)
export const AlertIcon = (p) => (
  <Svg strokeWidth="2.2" {...p}>
    <path d="M12 3l10 18H2z" />
    <path d="M12 10v5M12 18h.01" />
  </Svg>
)
export const InfoIcon = (p) => (
  <Svg strokeWidth="2.4" {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6M12 16.5h.01" />
  </Svg>
)
export const OfflineIcon = (p) => (
  <Svg {...p}>
    <path d="M2 8.5a15 15 0 0 1 20 0M5 12a10.5 10.5 0 0 1 14 0M8.5 15.5a5.5 5.5 0 0 1 7 0M12 19h.01M3 3l18 18" />
  </Svg>
)
export const RepeatIcon = (p) => (
  <Svg {...p}>
    <path d="M17 2l3 3-3 3" />
    <path d="M4 11V9a4 4 0 0 1 4-4h12" />
    <path d="M7 22l-3-3 3-3" />
    <path d="M20 13v2a4 4 0 0 1-4 4H4" />
  </Svg>
)
// The streak flame. Filled, so it takes fill instead of stroke.
export const FlameIcon = ({ filled = true, ...p }) => (
  <Svg strokeWidth={filled ? 1.5 : 1.8} fill={filled ? 'currentColor' : 'none'} {...p}>
    <path d="M12 2.5c.8 3.6 4.8 5.6 4.8 10.4a4.8 4.8 0 0 1-9.6 0c0-2.6 1.5-3.8 2-6.2 1 1 1.6 2.1 1.8 3.4 1-1.9 1.3-4.6 1-7.6z" />
  </Svg>
)
