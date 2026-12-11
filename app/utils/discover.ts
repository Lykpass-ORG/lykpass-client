import type { LocationQuery } from 'vue-router'
import { categories } from '~/data/events'
import type { Category, EventFormat } from '~/types'

/*
 * The catalogue's filters. They live in the page's address (so a search can be shared and Back works)
 * and are sent to GET /events as they are: nothing is filtered in the browser.
 */

export const WHEN_PRESETS = ['today', 'tomorrow', 'weekend', 'week', 'next-week'] as const
export type WhenPreset = (typeof WHEN_PRESETS)[number]
const FORMATS: readonly EventFormat[] = ['in-person', 'online', 'hybrid']

export interface DiscoverFilters {
  /** Words to find in the title, summary, venue, city or tags. */
  q: string
  city: string
  category: Category | ''
  format: EventFormat | ''
  /** A named date range; `from` / `to` are used instead when it is empty. */
  when: WhenPreset | ''
  /** "YYYY-MM-DD", both included. Either may be empty. */
  from: string
  to: string
  free: boolean
}
export const noFilters = (): DiscoverFilters => ({ q: '', city: '', category: '', format: '', when: '', from: '', to: '', free: false })

/** A category as the address writes it: "food-drink". */
export const categorySlug = (c: Category) => categoryCode(c).toLowerCase().replace(/_/g, '-')
const one = (v: LocationQuery[string] | undefined) => String((Array.isArray(v) ? v[0] : v) ?? '').trim()
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))

/** The filters an address asks for. Anything it doesn't recognise is ignored. */
export function readFilters(query: LocationQuery): DiscoverFilters {
  const cat = one(query.category)
  const format = one(query.format) as EventFormat
  const when = one(query.when) as WhenPreset
  const from = one(query.from), to = one(query.to)
  const preset = WHEN_PRESETS.includes(when) ? when : ''
  return {
    q: one(query.q).slice(0, 80),
    city: one(query.city).slice(0, 80),
    category: categories.find((c) => categorySlug(c) === cat.toLowerCase() || c === cat) ?? '',
    format: FORMATS.includes(format) ? format : '',
    when: preset,
    from: !preset && isDate(from) ? from : '',
    to: !preset && isDate(to) && (!isDate(from) || to >= from) ? to : '',
    free: ['1', 'true'].includes(one(query.free)),
  }
}

/** The address for a set of filters: only what is set is written. */
export function filtersQuery(f: DiscoverFilters): Record<string, string> {
  const out: Record<string, string> = {}
  if (f.q.trim()) out.q = f.q.trim()
  if (f.city) out.city = f.city
  if (f.category) out.category = categorySlug(f.category)
  if (f.format) out.format = f.format
  if (f.when) out.when = f.when
  else { if (f.from) out.from = f.from; if (f.to) out.to = f.to }
  if (f.free) out.free = '1'
  return out
}

/** 0 Sunday … 6 Saturday, for a calendar date. */
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

/**
 * The calendar days a date filter covers, `to` not included, given today's date where the visitor is.
 * Weeks run Monday to Sunday; "this weekend" is Saturday and Sunday (on a Sunday, what is left of it).
 * Null when no date is asked for.
 */
export function dateWindow(f: Pick<DiscoverFilters, 'when' | 'from' | 'to'>, today: string): { from: string | null; to: string | null } | null {
  const d = weekday(today)
  const monday = addDays(today, d === 0 ? 1 : 8 - d) // the Monday after today
  if (f.when === 'today') return { from: today, to: addDays(today, 1) }
  if (f.when === 'tomorrow') return { from: addDays(today, 1), to: addDays(today, 2) }
  if (f.when === 'weekend') return { from: d === 0 ? today : addDays(today, 6 - d), to: monday }
  if (f.when === 'week') return { from: today, to: monday }
  if (f.when === 'next-week') return { from: monday, to: addDays(monday, 7) }
  if (f.from || f.to) return { from: f.from || null, to: f.to ? addDays(f.to, 1) : null }
  return null
}

/**
 * GET /events for these filters: what is still to come, soonest first. `zone` is where the visitor is,
 * so that "today" starts at their midnight.
 */
export function discoverPath(f: DiscoverFilters, zone: string): string {
  const p = new URLSearchParams({ upcoming: 'true' })
  if (f.q.trim()) p.set('q', f.q.trim())
  if (f.city) p.set('city', f.city)
  if (f.category) p.set('category', categoryCode(f.category))
  if (f.format) p.set('format', formatCode(f.format))
  if (f.free) p.set('free', 'true')
  const range = dateWindow(f, todayIn(zone))
  const from = range?.from ? zonedToUtc(range.from, '00:00', zone) : null
  const to = range?.to ? zonedToUtc(range.to, '00:00', zone) : null
  if (from) p.set('starts_from', from.toISOString())
  if (to) p.set('starts_before', to.toISOString())
  return `/events?${p}`
}
