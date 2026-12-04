const publicationCalendar = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'Australia/Melbourne',
  calendar: 'gregory',
  numberingSystem: 'latn',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

// Keep the archive's spelling. Node and WebKit can disagree on month names
// (SEPT versus SEP), even when they agree on the timezone and calendar day.
const publicationMonths = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUNE', 'JULY', 'AUG', 'SEPT', 'OCT', 'NOV', 'DEC',
]

/** Format the author's Melbourne publication date consistently during SSR and hydration. */
export function fmtDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  const parts = Object.fromEntries(publicationCalendar.formatToParts(d).map(({ type, value }) => [type, value]))
  return `${parts.day} ${publicationMonths[Number(parts.month) - 1]} ${parts.year}`
}
