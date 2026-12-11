import type { Category, EventFormat, LykEvent, TierPreset } from '~/types'
import type { ApiEvent, ApiEventCategory, ApiEventFormat, ApiEventInput, ApiEventUpdate } from '~/utils/api'

/* The API speaks codes and minor units; the app speaks its own labels and major units. Map once, here. */

const CATEGORY: Record<ApiEventCategory, Category> = {
  MUSIC: 'Music', NIGHTLIFE: 'Nightlife', FOOD_DRINK: 'Food & Drink', ARTS_CULTURE: 'Arts & Culture',
  BUSINESS: 'Business', TECH: 'Tech', WELLNESS: 'Wellness', COMEDY: 'Comedy',
}
const FORMAT: Record<ApiEventFormat, EventFormat> = { IN_PERSON: 'in-person', ONLINE: 'online', HYBRID: 'hybrid' }
const invert = <K extends string, V extends string>(o: Record<K, V>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])) as Record<V, K>
const CATEGORY_CODE = invert(CATEGORY)
const FORMAT_CODE = invert(FORMAT)
const PRESETS: readonly TierPreset[] = ['individual', 'duo', 'trio', 'group-5', 'table', 'vip', 'custom']

/** Picture shown when an event has no cover. */
export const DEFAULT_COVER = '/images/crowd-golden.jpg'

/** Digits after the decimal point in a currency: 2 for NGN and GBP, 0 for JPY. */
const digits = (currency: string) => {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2 } catch { return 2 }
}
export const fromMinor = (n: number, currency: string) => n / 10 ** digits(currency)
export const toMinor = (n: number, currency: string) => Math.round(n * 10 ** digits(currency))

export const categoryCode = (c: Category): ApiEventCategory => CATEGORY_CODE[c]
export const formatCode = (f: EventFormat): ApiEventFormat => FORMAT_CODE[f]

export function toLykEvent(a: ApiEvent): LykEvent {
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    description: a.description,
    category: CATEGORY[a.category],
    tags: a.tags,
    format: FORMAT[a.format],
    // Live, ended and replay are worked out from the times where they are shown (shownStatus()).
    status: a.status === 'CANCELLED' ? 'cancelled' : 'scheduled',
    city: a.city,
    venue: a.venue,
    address: a.address,
    startsAt: a.starts_at,
    endsAt: a.ends_at,
    image: a.image_url || DEFAULT_COVER,
    country: a.country,
    currency: a.currency,
    organizer: { id: a.organizer.id, name: a.organizer.name, verified: a.organizer.verified, events: a.organizer.events, logo: a.organizer.logo_url },
    tiers: a.tiers.map((t) => ({
      id: t.id, name: t.name, preset: (PRESETS as readonly string[]).includes(t.preset) ? (t.preset as TierPreset) : 'custom',
      groupSize: t.group_size, capacity: t.capacity, remaining: t.remaining, description: t.description,
      price: fromMinor(t.price, a.currency), maxPerOrder: t.max_per_order, perks: t.perks,
    })),
    ageGuidance: a.age_guidance,
    refundPolicy: a.refund_policy,
    parking: a.parking,
    popularity: a.popularity,
    stream: a.stream ? { source: a.stream.source, joinOpensMinutesBefore: a.stream.join_opens_minutes_before, replayDays: a.stream.replay_days ?? undefined } : undefined,
    salesPaused: a.sales_paused,
  }
}

/** The fields of an edit the API stores. Anything else (moderation notes) stays on this device. */
export function toEventUpdate(p: Partial<LykEvent>): ApiEventUpdate {
  const out: ApiEventUpdate = {}
  if (p.title !== undefined) out.title = p.title
  if (p.summary !== undefined) out.summary = p.summary
  if (p.description !== undefined) out.description = p.description
  if (p.category !== undefined) out.category = categoryCode(p.category)
  if (p.tags !== undefined) out.tags = p.tags
  if (p.city !== undefined) out.city = p.city
  if (p.venue !== undefined) out.venue = p.venue
  if (p.address !== undefined) out.address = p.address
  if (p.startsAt !== undefined) out.starts_at = p.startsAt
  if (p.endsAt !== undefined) out.ends_at = p.endsAt
  if (p.image !== undefined) out.image_url = p.image === DEFAULT_COVER ? null : p.image
  if (p.ageGuidance !== undefined) out.age_guidance = p.ageGuidance
  if (p.refundPolicy !== undefined) out.refund_policy = p.refundPolicy
  if (p.parking !== undefined) out.parking = p.parking
  if (p.salesPaused !== undefined) out.sales_paused = p.salesPaused
  return out
}

export type NewEvent = Omit<ApiEventInput, 'category' | 'format' | 'tiers'> & {
  category: Category; format: EventFormat
  tiers: { name: string; preset: string; groupSize: number; capacity: number; description: string; price: number; maxPerOrder: number; perks: string[] }[]
}
export const toEventInput = (e: NewEvent, currency: string): ApiEventInput => ({
  ...e,
  category: categoryCode(e.category),
  format: formatCode(e.format),
  tiers: e.tiers.map((t) => ({ name: t.name, preset: t.preset, group_size: t.groupSize, capacity: t.capacity, description: t.description, price: toMinor(t.price, currency), max_per_order: t.maxPerOrder, perks: t.perks })),
})
