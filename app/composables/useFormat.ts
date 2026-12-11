/**
 * Locale-aware formatting. Prices are always naira and times always Lagos time; only the
 * conventions change with the language (e.g. "₦8,000" in English, "8.000 ₦" in German).
 * Reading the active locale makes these reactive, so computed values re-render on a language switch.
 */
const intlLocales: Record<string, string> = { en: 'en-NG', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' }
const tz = 'Africa/Lagos'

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

// Intl formatters are costly to build; cache one per locale + options.
const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>()
const numberFmt = (opts: Intl.NumberFormatOptions) => {
  const key = `n|${intlLocale()}|${JSON.stringify(opts)}`
  let f = cache.get(key) as Intl.NumberFormat | undefined
  if (!f) cache.set(key, (f = new Intl.NumberFormat(intlLocale(), opts)))
  return f
}
const dateFmt = (opts: Intl.DateTimeFormatOptions) => {
  const key = `d|${intlLocale()}|${JSON.stringify(opts)}`
  let f = cache.get(key) as Intl.DateTimeFormat | undefined
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(intlLocale(), { timeZone: tz, ...opts })))
  return f
}

/** A plain number in the active language, e.g. 1,250 or 1.250. */
export const fmtNumber = (n: number) => numberFmt({}).format(n)

/** An amount without the "Free" wording, e.g. ₦8,000, 8.000 ₦ or £12.50. Naira unless the event's currency is given. */
export const fmtNaira = (n: number, currency = 'NGN') => numberFmt({ style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)

/** The short symbol of a currency in the active language: ₦, £, €. */
export const currencySymbol = (currency = 'NGN') => numberFmt({ style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? currency

/** A ticket price: "Free" (translated) for 0, otherwise the amount (naira unless a currency is given). */
export const naira = (n: number, currency?: string) => (n === 0 ? (tryUseNuxtApp()?.$i18n?.t('common.free') ?? 'Free') : fmtNaira(n, currency))

/** A date in Lagos time; pass Intl options to change the shape. Accepts an ISO string, a Date or a timestamp. */
export const fmtDate = (d: string | number | Date, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  dateFmt(opts).format(new Date(d))

/** A clock time in Lagos time: "6:30pm" in English, "18:30" in French, German and Spanish. */
export const fmtTime = (d: string | number | Date) => {
  if (intlLocale() !== 'en-NG') return dateFmt({ hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(d))
  return dateFmt({ hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(d)).replace(/\s/g, '').toLowerCase()
}

export const priceFrom = (tiers: { price: number; remaining: number }[]) => {
  const open = tiers.filter((t) => t.remaining > 0)
  return open.length ? Math.min(...open.map((t) => t.price)) : null
}
