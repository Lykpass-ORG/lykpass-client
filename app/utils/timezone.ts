/*
 * Wall-clock time in an IANA time zone ⇄ an instant. Events carry their own zone ("Africa/Lagos"): the
 * organizer types "7 Dec, 19:00" as it will read at the venue and the API gets the instant in UTC.
 * Built on Intl only, so daylight saving rules come from the browser's own time zone data.
 */

const parts = new Map<string, Intl.DateTimeFormat>()
const partsFmt = (zone: string) => {
  let f = parts.get(zone)
  if (!f) parts.set(zone, (f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })))
  return f
}

/** True when the browser knows this IANA name. */
export const isTimeZone = (zone: string) => { try { partsFmt(zone); return true } catch { return false } }
/** A zone the browser can format in: the one given, else UTC. */
export const safeZone = (zone: string | null | undefined) => (zone && isTimeZone(zone) ? zone : 'UTC')

/** The clock in `zone` at instant `ms`, read as if it were UTC. Its distance from `ms` is the zone's offset then. */
const wallAsUtc = (ms: number, zone: string) => {
  const p: Record<string, number> = {}
  for (const x of partsFmt(zone).formatToParts(new Date(ms))) if (x.type !== 'literal') p[x.type] = Number(x.value)
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!)
}
/** Minutes `zone` is ahead of UTC at that instant: 60 for Lagos, -300 for New York in winter. */
export const zoneOffsetMinutes = (at: Date | number | string, zone: string) => {
  const ms = Math.floor(new Date(at).getTime() / 1000) * 1000
  return Math.round((wallAsUtc(ms, safeZone(zone)) - ms) / 60000)
}

/**
 * The instant at which clocks in `zone` read `date` ("YYYY-MM-DD") and `time` ("HH:MM"), or null for
 * input that isn't a date and time.
 *
 * How: take the wall time as if it were UTC, then subtract the zone's offset. The offset depends on
 * the instant we are looking for, so it is read twice: at the first guess, then at the corrected
 * instant (they differ only within a few hours of a daylight-saving change). E.g. 2026-07-01 19:00
 * in Europe/Berlin: guess 19:00Z, offset there +120 → 17:00Z, offset there still +120 → 17:00Z.
 * A time the clocks skip (02:30 on a spring-forward night) lands on the hour after it.
 */
export function zonedToUtc(date: string, time: string, zone: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const t = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!d || !t) return null
  const guess = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]))
  if (Number.isNaN(guess)) return null
  const z = safeZone(zone)
  const first = guess - (wallAsUtc(guess, z) - guess)
  return new Date(guess - (wallAsUtc(first, z) - first))
}

/** The date ("YYYY-MM-DD") and clock time ("HH:MM") an instant reads as in `zone`: the inverse of zonedToUtc. */
export function utcToZoned(at: Date | number | string, zone: string): { date: string; time: string } {
  const w = new Date(wallAsUtc(new Date(at).getTime(), safeZone(zone))).toISOString()
  return { date: w.slice(0, 10), time: w.slice(11, 16) }
}

/** Today's date ("YYYY-MM-DD") in `zone`. */
export const todayIn = (zone: string) => utcToZoned(Date.now(), zone).date

/** "YYYY-MM-DD" plus `days`, as a calendar date (no time zone involved). */
export const addDays = (date: string, days: number) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10)
}

/** The visitor's own zone, for a new event's default. */
export const browserTimeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' } }

const FALLBACK_ZONES = ['UTC', 'Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'Africa/Johannesburg', 'Africa/Cairo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Sao_Paulo', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Kuala_Lumpur', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney']
/** Every IANA zone the browser knows (a short list on browsers without Intl.supportedValuesOf), UTC first. */
export const timeZones = (): string[] => {
  let list: string[] = []
  try { list = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? [] } catch { /* older browsers */ }
  if (!list.length) list = FALLBACK_ZONES
  return list.includes('UTC') ? list : ['UTC', ...list]
}

/** "+01:00", "-05:00", "+05:30": a zone's distance from UTC at that instant. */
export const zoneOffsetLabel = (zone: string, at: Date | number | string = Date.now()) => {
  const m = zoneOffsetMinutes(at, zone), a = Math.abs(m)
  return `${m < 0 ? '-' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`
}
