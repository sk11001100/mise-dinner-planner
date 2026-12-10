// Small helpers for showing durations and clock times the same way everywhere.

/** 75 → "1 h 15 min", 45 → "45 min", 120 → "2 h" */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} h ${rest} min` : `${h} h`
}

/** The clock time for a plan offset: serveAt plus `offset` minutes (negative is before serving). */
export function atOffset(serveAt: Date | number | string, offset: number): Date {
  return new Date(new Date(serveAt).getTime() + offset * 60_000)
}

/** "18:45" or "6:45 PM" in the viewer's own locale. */
export function formatClock(date: Date | number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date)
}

/** A stable key for one step of one dish in a meal. */
export const stepKey = (dishId: string, stepId: string) => `${dishId}:${stepId}`

/** Recipe photos: the browser shrinks them to this many pixels on the long side before upload. */
export const PHOTO_MAX_SIDE = 1600
/** Largest photo the API accepts, in bytes. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
