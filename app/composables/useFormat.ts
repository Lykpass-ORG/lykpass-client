/**
 * Locale-aware formatting. Dates and times take the IANA zone to show them in: pass the event's
 * `timezone` so its page reads in the venue's local time. Anything that isn't an event (an order, a
 * deadline) names none and reads in the reader's own (plugins/viewer-zone.ts).
 * Only the conventions change with the language (e.g. "₦8,000" in English, "8.000 ₦" in German).
 * Reading the active locale makes these reactive, so computed values re-render on a language switch.
 */
const intlLocales: Record<string, string> = { en: 'en-NG', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' }
/** The reader's zone as long as nothing says where they are: only while the server renders. */
export const DEFAULT_TIME_ZONE = 'Africa/Lagos'

// Set synchronously by withLocale() for code that runs outside a component (e.g. head tags during SSR).
let forced: string | null = null

/** Run fn with an explicit language for the formatters. Synchronous only, so it is safe across concurrent SSR requests. */
export function withLocale<T>(code: string, fn: () => T): T {
  const prev = forced
  forced = code
  try { return fn() } finally { forced = prev }
}

/** The Intl locale for the active language (en-NG for English). */
export const intlLocale = (): string => {
  const code = forced ?? tryUseNuxtApp()?.$i18n?.locale.value ?? 'en'
  return intlLocales[code] ?? 'en-NG'
}

/** The reader's own time zone. */
export const viewerTimeZone = (): string => tryUseNuxtApp()?.$viewerZone?.value ?? (import.meta.client ? browserTimeZone() : DEFAULT_TIME_ZONE)

// Intl formatters are costly to build; cache one per locale + options.
const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>()
const numberFmt = (opts: Intl.NumberFormatOptions) => {
  const key = `n|${intlLocale()}|${JSON.stringify(opts)}`
  let f = cache.get(key) as Intl.NumberFormat | undefined
  if (!f) cache.set(key, (f = new Intl.NumberFormat(intlLocale(), opts)))
  return f
}
const dateFmt = (opts: Intl.DateTimeFormatOptions, timeZone?: string | null) => {
  const zone = safeZone(timeZone || viewerTimeZone())
  const key = `d|${intlLocale()}|${zone}|${JSON.stringify(opts)}`
  let f = cache.get(key) as Intl.DateTimeFormat | undefined
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(intlLocale(), { timeZone: zone, ...opts })))
  return f
}

/** A plain number in the active language, e.g. 1,250 or 1.250. */
export const fmtNumber = (n: number) => numberFmt({}).format(n)

/** An amount without the "Free" wording, e.g. ₦8,000, 8.000 ₦ or £12.50. Naira unless the event's currency is given. */
export const fmtNaira = (n: number, currency = 'NGN') => numberFmt({ style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)

/** The short symbol of a currency in the active language: ₦, £, €. */
export const currencySymbol = (currency = 'NGN') => numberFmt({ style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? currency

/** A currency's name in the active language: "Nigerian Naira", "Euro". */
export const currencyName = (currency: string) => {
  try { return new Intl.DisplayNames([intlLocale()], { type: 'currency' }).of(currency) ?? currency } catch { return currency }
}

/** The flag that stands for a currency: its country's (the code's first two letters), the EU's for the euro. None for one shared by several countries (XOF, XAF). */
export const currencyFlag = (currency: string) => (currency.startsWith('X') ? null : currency.slice(0, 2))

/** Several things in one sentence: "₦1,200,000 and €300". */
export const fmtList = (items: string[]) => new Intl.ListFormat(intlLocale(), { type: 'conjunction' }).format(items)

/** A ticket price: "Free" (translated) for 0, otherwise the amount (naira unless a currency is given). */
export const naira = (n: number, currency?: string) => (n === 0 ? (tryUseNuxtApp()?.$i18n?.t('common.free') ?? 'Free') : fmtNaira(n, currency))

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
/**
 * A date; pass Intl options to change the shape, and the event's `timezone` to show it in the venue's
 * local time (the reader's own without one). Accepts an ISO string, a Date or a timestamp.
 */
export const fmtDate = (d: string | number | Date, opts: Intl.DateTimeFormatOptions | null = DAY, timeZone?: string | null) =>
  dateFmt(opts ?? DAY, timeZone).format(new Date(d))

/** A clock time, in `timeZone` (the reader's own without one): "6:30pm" in English, "18:30" in French, German and Spanish. */
export const fmtTime = (d: string | number | Date, timeZone?: string | null) => {
  if (intlLocale() !== 'en-NG') return dateFmt({ hour: '2-digit', minute: '2-digit', hour12: false }, timeZone).format(new Date(d))
  return dateFmt({ hour: 'numeric', minute: '2-digit', hour12: true }, timeZone).format(new Date(d)).replace(/\s/g, '').toLowerCase()
}

/** A zone's short name at that moment: "WAT", "BST", "GMT+8" ("MEZ" for CET in German). The same as in our emails. */
export const zoneLabel = (timeZone: string | null | undefined, at: string | number | Date = Date.now()) =>
  zoneShortName(safeZone(timeZone || viewerTimeZone()), at, intlLocale().slice(0, 2))

/** A zone in full: "West Africa Time (WAT, GMT+1)", "Malaysia Time (GMT+8)". */
export const zoneFullLabel = (timeZone: string, at: string | number | Date = Date.now()) => {
  const long = dateFmt({ timeZoneName: 'long' }, timeZone).formatToParts(new Date(at)).find((p) => p.type === 'timeZoneName')?.value ?? ''
  const short = [...new Set([zoneLabel(timeZone, at), gmtLabel(safeZone(timeZone), at)])].join(', ')
  return long && !long.startsWith('GMT') ? `${upperFirst(long)} (${short})` : short
}

/** When an event happens on the reader's own clock, or '' when that reads the same as the event's. */
export const fmtYourTime = (e: { startsAt: string; endsAt: string; timezone: string }) => {
  const mine = viewerTimeZone()
  return zoneOffsetMinutes(e.startsAt, mine) === zoneOffsetMinutes(e.startsAt, e.timezone) ? '' : fmtEventWhen({ ...e, timezone: mine })
}

/**
 * When an event happens, in its own zone: "Sat, 5 Dec · 7:00pm – 11:00pm WAT", or with both dates when
 * it runs for more than a day: "Fri, 4 Dec, 6:00pm – Sun, 6 Dec, 11:00pm WAT".
 */
export const fmtEventWhen = (e: { startsAt: string; endsAt: string; timezone?: string | null }, opts: Intl.DateTimeFormatOptions = DAY) => {
  const zone = e.timezone
  const short = new Date(e.endsAt).getTime() - new Date(e.startsAt).getTime() <= 24 * 3600_000
  if (short) return `${fmtDate(e.startsAt, opts, zone)} · ${fmtTime(e.startsAt, zone)} – ${fmtTime(e.endsAt, zone)} ${zoneLabel(zone, e.startsAt)}`
  return `${fmtDate(e.startsAt, opts, zone)}, ${fmtTime(e.startsAt, zone)} – ${fmtDate(e.endsAt, opts, zone)}, ${fmtTime(e.endsAt, zone)} ${zoneLabel(zone, e.startsAt)}`
}

export const priceFrom = (tiers: { price: number; remaining: number }[]) => {
  const open = tiers.filter((t) => t.remaining > 0)
  return open.length ? Math.min(...open.map((t) => t.price)) : null
}
