import type { Category, EventFormat, EventStatus, TierPreset } from '~/types'

/**
 * Translate outside a component (composables, data helpers, plain functions).
 * In components prefer `const { t } = useI18n()` or `$t` in templates.
 * Reads the active locale, so it stays reactive inside computed values.
 */
export function tr(key: string, params?: Record<string, unknown> | number): string {
  const i18n = tryUseNuxtApp()?.$i18n
  if (!i18n) return key
  return typeof params === 'number' ? i18n.t(key, params) : i18n.t(key, params ?? {})
}

/** Plural-aware translate outside a component: picks the form for `count` and passes it as {n}. */
export const trn = (key: string, count: number, params: Record<string, unknown> = {}) => {
  const i18n = tryUseNuxtApp()?.$i18n
  return i18n ? i18n.t(key, { n: count, ...params }, count) : key
}

const categoryKeys: Record<Category, string> = {
  Music: 'music', Nightlife: 'nightlife', 'Food & Drink': 'foodDrink', 'Arts & Culture': 'artsCulture',
  Business: 'business', Tech: 'tech', Wellness: 'wellness', Comedy: 'comedy', Sports: 'sports', Film: 'film', Fashion: 'fashion',
  Education: 'education', Family: 'family', Community: 'community', Charity: 'charity', Faith: 'faith', Gaming: 'gaming', Travel: 'travel', Other: 'other',
}
const formatKeys: Record<EventFormat, string> = { 'in-person': 'inPerson', online: 'online', hybrid: 'hybrid' }
const statusKeys: Record<EventStatus, string> = {
  draft: 'draft', scheduled: 'scheduled', 'starting-soon': 'startingSoon', live: 'live', ended: 'ended', replay: 'replay', cancelled: 'cancelled',
}
const presetKeys: Record<TierPreset, string> = {
  individual: 'individual', duo: 'duo', trio: 'trio', 'group-5': 'group5', table: 'table', vip: 'vip', custom: 'custom',
}

/** Display label for an event category (the stored value stays English). */
export const categoryLabel = (c: Category) => tr(`enums.category.${categoryKeys[c]}`)
/** A saved interest as it is shown. Interests are stored in English (they match event text); one that is a category reads in the active language. */
export const interestLabel = (interest: string) => {
  const c = (Object.keys(categoryKeys) as Category[]).find((x) => x.toLowerCase() === interest)
  if (!c) return interest
  const label = categoryLabel(c)
  // Mid-sentence and on chips it is lowercase, except in German, where nouns keep their capital.
  return String(unref(tryUseNuxtApp()?.$i18n?.locale)) === 'de' ? label : label.toLowerCase()
}
export const formatLabel = (f: EventFormat) => tr(`enums.format.${formatKeys[f]}`)
export const statusLabel = (s: EventStatus) => tr(`enums.status.${statusKeys[s]}`)
export const presetLabel = (p: TierPreset) => tr(`enums.preset.${presetKeys[p]}`)

const prefixRe = /^\/(en|fr|de|es)(?=\/|$)/

/** A path without its language prefix: "/de/organizer/team" -> "/organizer/team". Use before comparing routes. */
export const stripLocale = (path: string) => path.replace(prefixRe, '') || '/'

/**
 * A `?next=` value we are willing to follow after sign-in: a path on this site, or ''.
 * Rejects absolute and protocol-relative URLs ("//evil.example", "/\evil.example") so a crafted link can
 * never bounce a freshly signed-in person to another site.
 */
export const safeNext = (value: unknown) => {
  const n = typeof value === 'string' ? value : ''
  return n.startsWith('/') && !n.startsWith('//') && !n.includes('\\') ? n : ''
}

/** A path in the active language: "/events" -> "/en/events" or "/de/events". Use for navigateTo/router.push. */
export const localize = (path: string) => {
  const lp = tryUseNuxtApp()?.$localePath
  return lp ? lp(path) : path
}
