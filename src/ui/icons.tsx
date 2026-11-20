// Line icons, drawn for Nabd. Decorative icons are hidden from screen readers.
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }

export const PlusIcon = () => (
  <svg viewBox="0 0 24 24" {...base}>
    <rect x="4" y="3.5" width="16" height="17" rx="3" />
    <path d="M12 8.5v7M8.5 12h7" />
  </svg>
)

export const ListIcon = () => (
  <svg viewBox="0 0 24 24" {...base}>
    <path d="M9 6.5h11M9 12h11M9 17.5h11" />
    <circle cx="4.5" cy="6.5" r="1" />
    <circle cx="4.5" cy="12" r="1" />
    <circle cx="4.5" cy="17.5" r="1" />
  </svg>
)

export const GearIcon = () => (
  <svg viewBox="0 0 24 24" {...base}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5" />
  </svg>
)

/** The Nabd mark: a pulse line. */
export const PulseMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} {...base} strokeWidth={3}>
    <path d="M4 26h9l4-11 7 22 6-16 3 5h11" />
  </svg>
)
