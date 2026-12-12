import type { Category, EventFormat, EventVisibility, LykEvent, TierPreset, TierSaleStatus } from '~/types'
import type { ApiEvent, ApiEventCategory, ApiEventFormat, ApiEventVisibility, ApiTierSaleStatus } from '~/utils/api'

/* The API speaks codes and minor units; the app speaks its own labels and major units. Map once, here. */

const CATEGORY: Record<ApiEventCategory, Category> = {
  MUSIC: 'Music', NIGHTLIFE: 'Nightlife', FOOD_DRINK: 'Food & Drink', ARTS_CULTURE: 'Arts & Culture',
  BUSINESS: 'Business', TECH: 'Tech', WELLNESS: 'Wellness', COMEDY: 'Comedy', SPORTS: 'Sports', FILM: 'Film',
  FASHION: 'Fashion', EDUCATION: 'Education', FAMILY: 'Family', COMMUNITY: 'Community', CHARITY: 'Charity',
  FAITH: 'Faith', GAMING: 'Gaming', TRAVEL: 'Travel', OTHER: 'Other',
}
const FORMAT: Record<ApiEventFormat, EventFormat> = { IN_PERSON: 'in-person', ONLINE: 'online', HYBRID: 'hybrid' }
const SALE: Record<ApiTierSaleStatus, TierSaleStatus> = { ON_SALE: 'on-sale', SCHEDULED: 'scheduled', ENDED: 'ended', SOLD_OUT: 'sold-out' }
const invert = <K extends string, V extends string>(o: Record<K, V>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])) as Record<V, K>
const CATEGORY_CODE = invert(CATEGORY)
const FORMAT_CODE = invert(FORMAT)
const PRESETS: readonly TierPreset[] = ['individual', 'duo', 'trio', 'group-5', 'table', 'vip', 'custom']

/** Picture shown when an event has no cover. */
export const DEFAULT_COVER = '/images/crowd-golden.jpg'
/** Our own pictures an organizer can pick as a cover instead of uploading one. */
export const STOCK_COVERS = ['/images/live-singer.jpg', '/images/party-crowd.jpg', '/images/festival-stage.jpg', '/images/dance-floor.jpg', '/images/crowd-golden.jpg', '/images/organizer-orange.jpg', '/images/waxprint-dancers.jpg', '/images/portrait-orange-blazer.jpg'] as const

/** Digits after the decimal point in a currency: 2 for NGN and GBP, 0 for JPY. */
const digits = (currency: string) => {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2 } catch { return 2 }
}
export const fromMinor = (n: number, currency: string) => n / 10 ** digits(currency)
export const toMinor = (n: number, currency: string) => Math.round(n * 10 ** digits(currency))

export const categoryCode = (c: Category): ApiEventCategory => CATEGORY_CODE[c]
export const formatCode = (f: EventFormat): ApiEventFormat => FORMAT_CODE[f]
export const visibilityCode = (v: EventVisibility): ApiEventVisibility => (v === 'unlisted' ? 'UNLISTED' : 'PUBLIC')

/**
 * An event as the app uses it. The same shape serves the public catalogue and the organizer's own view;
 * the organizer-only fields (`onlineUrl`, `ticketsSold`, `ticketsTotal`, `hasBookings`, `publishBlockers`, tier `sold`,
 * hidden tiers) are filled only when the API sent them.
 */
export function toLykEvent(a: ApiEvent): LykEvent {
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    description: a.description,
    category: CATEGORY[a.category] ?? 'Other',
    tags: a.tags,
    format: FORMAT[a.format],
    // Live, ended and replay are worked out from the times where they are shown (shownStatus()).
    status: a.status === 'DRAFT' ? 'draft' : a.status === 'CANCELLED' ? 'cancelled' : 'scheduled',
    city: a.city,
    venue: a.venue,
    address: a.address,
    startsAt: a.starts_at,
    endsAt: a.ends_at,
    timezone: a.timezone || 'UTC',
    visibility: a.visibility === 'UNLISTED' ? 'unlisted' : 'public',
    publishedAt: a.published_at ?? null,
    cancelledAt: a.cancelled_at ?? null,
    image: a.image_url || DEFAULT_COVER,
    hasUploadedCover: !!a.has_uploaded_cover,
    faqs: a.faqs ?? [],
    agenda: a.agenda ?? [],
    lineup: (a.lineup ?? []).map((p) => ({ name: p.name, role: p.role, photoKey: p.photo_key ?? null, photoUrl: p.photo_url ?? null })),
    country: a.country,
    latitude: a.latitude ?? null,
    longitude: a.longitude ?? null,
    placeId: a.place_id ?? null,
    currency: a.currency,
    language: a.language ?? null,
    translated: !!a.translated,
    organizer: { id: a.organizer.id, name: a.organizer.name, verified: a.organizer.verified, events: a.organizer.events, logo: a.organizer.logo_url },
    tiers: a.tiers.map((t) => ({
      id: t.id, name: t.name, preset: (PRESETS as readonly string[]).includes(t.preset) ? (t.preset as TierPreset) : 'custom',
      groupSize: t.group_size, capacity: t.capacity, remaining: t.remaining, description: t.description,
      price: fromMinor(t.price, a.currency), fee: fromMinor(t.fee ?? 0, a.currency), maxPerOrder: t.max_per_order, minPerOrder: t.min_per_order ?? 1,
      salesStartsAt: t.sales_starts_at ?? null, salesEndsAt: t.sales_ends_at ?? null, saleStatus: SALE[t.sale_status] ?? 'on-sale',
      hidden: !!t.hidden, ...(t.sold != null ? { sold: t.sold } : {}), perks: t.perks,
    })),
    ageGuidance: a.age_guidance,
    refundPolicy: a.refund_policy,
    parking: a.parking,
    popularity: a.popularity,
    stream: a.stream ? { source: a.stream.source, joinOpensMinutesBefore: a.stream.join_opens_minutes_before, replayDays: a.stream.replay_days ?? undefined } : undefined,
    salesPaused: a.sales_paused,
    ...(a.online_url !== undefined ? { onlineUrl: a.online_url } : {}),
    ...(a.tickets_sold != null ? { ticketsSold: a.tickets_sold } : {}),
    ...(a.tickets_total != null ? { ticketsTotal: a.tickets_total } : {}),
    ...(a.has_bookings != null ? { hasBookings: a.has_bookings } : {}),
    ...(a.publish_blockers != null ? { publishBlockers: a.publish_blockers } : {}),
    createdAt: a.created_at,
    updatedAt: a.updated_at,
  }
}

/** What the public catalogue holds for an organizer's event: no hidden tiers, nothing only the organizer sees. */
export function toPublicEvent(e: LykEvent): LykEvent {
  const { onlineUrl: _o, ticketsSold: _s, ticketsTotal: _t, hasBookings: _h, publishBlockers: _b, ...rest } = e
  return { ...rest, tiers: e.tiers.filter((t) => !t.hidden).map(({ sold: _sold, ...t }) => t) }
}
