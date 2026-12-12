import type { Category, EventAgendaItem, EventFaq, EventFormat, EventLineupItem, EventVisibility, LykEvent, PublishBlocker, TicketTier } from '~/types'
import type { ApiEventInput, ApiEventTierInput, ApiEventUpdate } from '~/utils/api'
import type { DraftTier } from '~/composables/useCopilot'
import { presetFor } from '~/data/tierPresets'

/*
 * The event form shared by the create wizard and the manage page (components/org/event/*): what is
 * typed, how it becomes an API body, and the rules the API will check, so problems show before saving.
 */

/** Limits the API enforces (lykpass-api: app/modules/events/schemas.py). */
export const EVENT_LIMITS = {
  title: 140, titleMin: 3, summary: 280, description: 10_000, short: 80, venue: 140, address: 255, age: 140, refund: 500,
  tags: 12, tag: 30, slug: 80, slugMin: 3, url: 2048, faqs: 20, question: 200, answer: 1000, agenda: 40, agendaTitle: 120, agendaText: 300,
  lineup: 40, person: 80, tiers: 20, tierName: 60, tierText: 200, perks: 10, perk: 60, perOrder: 50, groupSize: 50, capacity: 100_000,
} as const
/** Addresses under /events that are pages of their own, so no event can take them. */
const RESERVED_SLUGS = new Set(['saved', 'cities', 'new', 'search'])

export interface EventForm {
  title: string; summary: string; description: string; category: Category; tags: string[]; ageGuidance: string; refund: string; parking: boolean
  format: EventFormat; city: string; venue: string; address: string
  /** ISO 3166-1 alpha-2: where it is held. Decides the currency tickets are priced in. '' until chosen. */ country: string
  /** Where the venue is on the map, held only while it was picked from the suggestions and not retyped. */ latitude: number | null; longitude: number | null
  /** Google's id for that place, or ''. */ placeId: string
  /** The time zone Google gives for that place, or ''. Not sent: it sets `timezone` (useEventZone). */ placeZone: string
  /** Calendar dates ("YYYY-MM-DD") and clock times ("HH:MM") as they read in `timezone`. */
  date: string; endDate: string; start: string; end: string
  /** IANA name, e.g. "Africa/Lagos". */ timezone: string
  visibility: EventVisibility
  /** The custom link (/events/<slug>). Empty: the API makes one from the title. */ slug: string
  /** One of our own pictures (STOCK_COVERS), or '' for none. An uploaded cover is kept by the API, not here. */ image: string
  streamSource: 'lykluk' | 'external'
  /** Where it is watched when the stream isn't on Lykluk. */ onlineUrl: string
  replayDays: number; joinOpens: number
  faqs: EventFaq[]; agenda: EventAgendaItem[]; lineup: EventLineupItem[]
}

export const blankEventForm = (over: Partial<EventForm> = {}): EventForm => ({
  title: '', summary: '', description: '', category: 'Music', tags: [], ageGuidance: '', refund: '', parking: false,
  format: 'in-person', city: '', venue: '', address: '', country: '', latitude: null, longitude: null, placeId: '', placeZone: '', date: '', endDate: '', start: '19:00', end: '22:00', timezone: browserTimeZone(),
  visibility: 'public', slug: '', image: '/images/party-crowd.jpg', streamSource: 'lykluk', onlineUrl: '', replayDays: 0, joinOpens: 30,
  faqs: [], agenda: [], lineup: [], ...over,
})

/** The form for an event that exists: its times read in its own zone. */
export function formFromEvent(e: LykEvent): EventForm {
  const s = utcToZoned(e.startsAt, e.timezone), en = utcToZoned(e.endsAt, e.timezone)
  return {
    title: e.title, summary: e.summary, description: e.description, category: e.category, tags: [...e.tags], ageGuidance: e.ageGuidance, refund: e.refundPolicy, parking: e.parking,
    format: e.format, city: e.city, venue: e.venue, address: e.address, country: e.country, latitude: e.latitude ?? null, longitude: e.longitude ?? null, placeId: e.placeId ?? '', placeZone: '', date: s.date, endDate: en.date, start: s.time, end: en.time, timezone: e.timezone,
    visibility: e.visibility, slug: e.slug, image: e.hasUploadedCover ? '' : e.image,
    streamSource: e.stream?.source ?? 'lykluk', onlineUrl: e.onlineUrl ?? '', replayDays: e.stream?.replayDays ?? 0, joinOpens: e.stream?.joinOpensMinutesBefore ?? 30,
    faqs: e.faqs.map((x) => ({ ...x })), agenda: e.agenda.map((x) => ({ ...x })), lineup: e.lineup.map((x) => ({ name: x.name, role: x.role, photoKey: x.photoKey ?? null, photoUrl: x.photoUrl ?? null })),
  }
}

/** A form read back from this device (an autosaved draft, possibly from an older version of the app). */
export function reviveEventForm(raw: unknown): EventForm {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const base = blankEventForm()
  const out = { ...base } as Record<string, unknown>
  for (const k of Object.keys(base)) if (v[k] !== undefined && v[k] !== null && typeof v[k] === typeof (base as unknown as Record<string, unknown>)[k]) out[k] = v[k]
  const f = out as unknown as EventForm
  // Older drafts kept tags as "a, b" and the refund policy as `refund`; the stream link as `fallbackLink`.
  if (typeof v.tags === 'string') f.tags = cleanTags(v.tags.split(','))
  if (!Array.isArray(f.tags)) f.tags = []
  if (typeof v.fallbackLink === 'string' && !f.onlineUrl) f.onlineUrl = v.fallbackLink
  if (!categoryCode(f.category)) f.category = base.category
  if (!isTimeZone(f.timezone)) f.timezone = base.timezone
  for (const k of ['faqs', 'agenda', 'lineup'] as const) if (!Array.isArray(f[k])) (f[k] as unknown[]) = []
  const str = (x: unknown) => (typeof x === 'string' ? x : '')
  f.lineup = (f.lineup as unknown[]).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').map((x) => ({ name: str(x.name), role: str(x.role), photoKey: str(x.photoKey) || null, photoUrl: str(x.photoUrl) || null }))
  // The pin is two numbers or nothing (null isn't caught by the type check above).
  const lat = v.latitude, lng = v.longitude
  const pinned = typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  f.latitude = pinned ? lat : null
  f.longitude = pinned ? lng : null
  if (!pinned) f.placeId = f.placeZone = ''
  if (!/^[A-Z]{2}$/.test(f.country)) f.country = ''
  return f
}

/** "Rooftop Jazz Night: Lagos!" → "rooftop-jazz-night-lagos": the same rule the API uses for a link. */
export const slugify = (text: string) =>
  text.normalize('NFKD').replace(/[^\x00-\x7F]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, EVENT_LIMITS.slug).replace(/-+$/, '')
/** What is wrong with a typed link, as an i18n key, or '' when it is fine (or empty: the API makes one). */
export const slugProblem = (slug: string): string => {
  const s = slug.trim().toLowerCase()
  if (!s) return ''
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)) return 'orgEvents.form.err.slugChars'
  if (s.length < EVENT_LIMITS.slugMin) return 'orgEvents.form.err.slugShort'
  if (RESERVED_SLUGS.has(s)) return 'orgEvents.form.err.slugTaken'
  return ''
}

/** Lowercased, trimmed, without repeats or empties, within the API's limits. */
export const cleanTags = (tags: string[]) => [...new Set(tags.map((x) => x.trim().toLowerCase().replace(/^#/, '').slice(0, EVENT_LIMITS.tag)).filter(Boolean))].slice(0, EVENT_LIMITS.tags)

/**
 * The instants the form describes. An end time at or before the start on the same day means the event
 * runs past midnight (`overnight`), as people expect when they type 22:00 → 02:00.
 */
export function formTimes(f: Pick<EventForm, 'date' | 'endDate' | 'start' | 'end' | 'timezone'>) {
  const start = f.date ? zonedToUtc(f.date, f.start, f.timezone) : null
  const endDay = f.endDate && f.endDate > f.date ? f.endDate : f.date
  let end = start && endDay ? zonedToUtc(endDay, f.end, f.timezone) : null
  const overnight = !!start && !!end && endDay === f.date && end.getTime() < start.getTime()
  if (overnight) end = zonedToUtc(addDays(f.date, 1), f.end, f.timezone)
  return { start, end, overnight, sameInstant: !!start && !!end && start.getTime() === end.getTime() }
}

const filled = (s: string) => s.trim().length > 0
/** Rows someone started; fully empty rows are dropped when saving. */
const cleanFaqs = (f: EventForm) => f.faqs.filter((x) => filled(x.question) || filled(x.answer)).map((x) => ({ question: x.question.trim(), answer: x.answer.trim() }))
const cleanAgenda = (f: EventForm) => f.agenda.filter((x) => filled(x.title) || filled(x.description)).map((x) => ({ time: x.time, title: x.title.trim(), description: x.description.trim() }))
const cleanLineup = (f: EventForm) => f.lineup.filter((x) => filled(x.name) || filled(x.role) || !!x.photoKey).map((x) => ({ name: x.name.trim(), role: x.role.trim(), photo_key: x.photoKey || null }))
const streamUrl = (f: EventForm) => (f.format !== 'in-person' && f.streamSource === 'external' ? f.onlineUrl.trim() : '')

/** Everything about the event except its tiers, as the API takes it. Needs a date (see formProblems). */
export function eventBody(f: EventForm): Omit<ApiEventInput, 'tiers' | 'publish'> {
  const { start, end } = formTimes(f)
  const online = f.format === 'online'
  const slug = f.slug.trim().toLowerCase()
  // The pin describes the venue: an online event has none.
  const pinned = !online && f.latitude !== null && f.longitude !== null
  return {
    ...(f.country ? { country: f.country } : {}),
    latitude: pinned ? f.latitude : null, longitude: pinned ? f.longitude : null, place_id: pinned && f.placeId ? f.placeId.slice(0, 255) : null,
    title: f.title.trim(), summary: f.summary.trim(), description: f.description.trim(), category: categoryCode(f.category), tags: cleanTags(f.tags), format: formatCode(f.format),
    city: online ? '' : f.city.trim(), venue: online ? '' : f.venue.trim(), address: online ? '' : f.address.trim(),
    starts_at: start?.toISOString() ?? '', ends_at: end?.toISOString() ?? '', timezone: f.timezone, visibility: visibilityCode(f.visibility),
    ...(slug ? { slug } : {}),
    image_url: f.image || null, online_url: streamUrl(f) || null, age_guidance: f.ageGuidance.trim(), refund_policy: f.refund.trim(), parking: online ? false : f.parking,
    stream: f.format === 'in-person' ? null : { source: f.streamSource, join_opens_minutes_before: Math.max(0, Math.min(1440, Math.round(f.joinOpens) || 0)), replay_days: Math.max(0, Math.min(90, Math.round(f.replayDays) || 0)) || null },
    faqs: cleanFaqs(f), agenda: cleanAgenda(f), lineup: cleanLineup(f),
  }
}

/** Only the fields of `next` that differ from `prev`: what a PATCH needs to send. */
export function changedFields(prev: ApiEventUpdate, next: ApiEventUpdate): ApiEventUpdate {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(next)) if (JSON.stringify(v) !== JSON.stringify((prev as Record<string, unknown>)[k])) out[k] = v
  return out as ApiEventUpdate
}

/**
 * What stops the details from being saved, by the API's name for the field it is about, as sentences in
 * the reader's language. `strict` adds what a public event needs on top (a country, a place to go,
 * somewhere to watch); a draft needs only a title and a date.
 */
export function fieldProblems(f: EventForm, opts: { strict?: boolean; mustBeFuture?: boolean } = {}): Record<string, string> {
  const e: Record<string, string> = {}
  const { start, end, sameInstant } = formTimes(f)
  if (f.title.trim().length < EVENT_LIMITS.titleMin) e.title = tr('orgEvents.form.err.title')
  if (!start || !end) e.starts_at = tr('orgEvents.form.err.date')
  else if (sameInstant) e.starts_at = tr('orgEvents.form.err.endSame')
  else if (opts.mustBeFuture && start.getTime() <= Date.now()) e.starts_at = tr('orgEvents.form.err.future')
  if (slugProblem(f.slug)) e.slug = tr(slugProblem(f.slug))
  const url = streamUrl(f)
  if (url && (!url.startsWith('https://') || url.length < 12 || /\s/.test(url))) e.online_url = tr('orgEvents.form.err.streamLink')
  if (f.faqs.some((x) => filled(x.question) !== filled(x.answer))) e.faqs = tr('orgEvents.form.err.faq')
  if (f.agenda.some((x) => filled(x.description) && !filled(x.title))) e.agenda = tr('orgEvents.form.err.agenda')
  if (f.lineup.some((x) => (filled(x.role) || !!x.photoKey) && !filled(x.name))) e.lineup = tr('orgEvents.form.err.lineup')
  if (opts.strict) {
    if (!f.country) e.country = tr('orgEvents.form.err.country')
    if (f.format !== 'online') {
      if (!f.venue.trim()) e.venue = tr('orgEvents.form.err.venue')
      if (!f.city.trim()) e.city = tr('orgEvents.form.err.city')
    }
    if (f.format !== 'in-person' && f.streamSource === 'external' && !url) e.online_url = tr('orgEvents.form.err.streamLink')
  }
  return e
}
/** The same as a list of sentences, for a summary of everything in the way. */
export const formProblems = (f: EventForm, opts: { strict?: boolean; mustBeFuture?: boolean } = {}): string[] => [...new Set(Object.values(fieldProblems(f, opts)))]

/** The parts the form is filled in by (the wizard's steps; the manage page shows them all at once). */
export type FormPart = 'basics' | 'where' | 'when' | 'story' | 'tickets' | 'extras' | 'publish'
const PART_FIELDS: Record<Exclude<FormPart, 'tickets'>, string[]> = {
  basics: ['title', 'category', 'format'],
  where: ['country', 'venue', 'city', 'address', 'latitude', 'longitude', 'place_id', 'online_url', 'stream'],
  when: ['starts_at', 'ends_at', 'timezone'],
  story: ['summary', 'description', 'tags', 'image_url'],
  extras: ['lineup', 'agenda', 'faqs', 'refund_policy', 'age_guidance', 'parking'],
  publish: ['slug', 'visibility'],
}
/** Where a field (by the API's name for it) is edited. */
export const partOfField = (field: string): FormPart =>
  field.startsWith('tiers') ? 'tickets' : ((Object.keys(PART_FIELDS) as (keyof typeof PART_FIELDS)[]).find((p) => PART_FIELDS[p].includes(field)) ?? 'basics')
/** Only the problems of one part. */
export const partProblems = (all: Record<string, string>, part: FormPart): Record<string, string> =>
  Object.fromEntries(Object.entries(all).filter(([k]) => partOfField(k) === part))

/** The API's own publish rules (`publish_blockers`), worked out from the form so the checklist is live. */
export function formBlockers(f: EventForm, tiers: Pick<DraftTier, 'hidden'>[]): PublishBlocker[] {
  const out: PublishBlocker[] = []
  const { start } = formTimes(f)
  if (!start || start.getTime() <= Date.now()) out.push('starts_at')
  if (!tiers.some((t) => !t.hidden)) out.push('tiers')
  if (f.format !== 'online') {
    if (!f.venue.trim()) out.push('venue')
    if (!f.city.trim()) out.push('city')
  }
  return out
}

/* ---- ticket tiers ---- */

const salesInstant = (date: string, time: string, zone: string) => (date ? zonedToUtc(date, time, zone)?.toISOString() ?? null : null)

/** A tier as the API takes it: prices in minor units, the sales window as instants. */
export const tierBody = (t: DraftTier, currency: string, zone: string): ApiEventTierInput => ({
  name: t.name.trim(), preset: t.preset, group_size: t.groupSize, capacity: t.capacity, description: t.description.trim(), price: toMinor(Math.max(0, t.price), currency),
  max_per_order: t.maxPerOrder, min_per_order: t.minPerOrder,
  sales_starts_at: salesInstant(t.salesStartDate, t.salesStartTime, zone), sales_ends_at: salesInstant(t.salesEndDate, t.salesEndTime, zone),
  hidden: t.hidden, perks: [...new Set(t.perks.map((p) => p.trim().slice(0, EVENT_LIMITS.perk)).filter(Boolean))].slice(0, EVENT_LIMITS.perks),
})

/** A saved tier, ready to edit: its sales window read in the event's zone. */
export function tierFromEvent(t: TicketTier, zone: string): DraftTier {
  const from = t.salesStartsAt ? utcToZoned(t.salesStartsAt, zone) : null
  const to = t.salesEndsAt ? utcToZoned(t.salesEndsAt, zone) : null
  return {
    uid: t.id, id: t.id, name: t.name, preset: t.preset, groupSize: t.groupSize, price: t.price, capacity: t.capacity, minPerOrder: t.minPerOrder, maxPerOrder: t.maxPerOrder,
    description: t.description, perks: [...t.perks], hidden: t.hidden, salesStartDate: from?.date ?? '', salesStartTime: from?.time ?? '09:00', salesEndDate: to?.date ?? '', salesEndTime: to?.time ?? '18:00',
    sold: t.sold ?? t.capacity - t.remaining,
  }
}

/** A tier read back from this device (an autosaved draft from an older version may lack the newer fields). */
export function reviveTier(raw: unknown): DraftTier {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Partial<DraftTier>
  const base = newTier('custom')
  const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d)
  const str = (x: unknown, d: string) => (typeof x === 'string' ? x : d)
  return {
    uid: str(v.uid, base.uid), ...(typeof v.id === 'string' ? { id: v.id } : {}), name: str(v.name, ''), preset: presetFor(v.preset as DraftTier['preset']) ? v.preset! : 'custom',
    groupSize: Math.max(1, num(v.groupSize, 1)), price: Math.max(0, num(v.price, 0)), capacity: Math.max(1, num(v.capacity, 50)), minPerOrder: Math.max(1, num(v.minPerOrder, 1)), maxPerOrder: Math.max(1, num(v.maxPerOrder, 4)),
    description: str(v.description, ''), perks: Array.isArray(v.perks) ? v.perks.filter((p): p is string => typeof p === 'string') : [], hidden: v.hidden === true,
    salesStartDate: str(v.salesStartDate, ''), salesStartTime: str(v.salesStartTime, base.salesStartTime), salesEndDate: str(v.salesEndDate, ''), salesEndTime: str(v.salesEndTime, base.salesEndTime), sold: 0,
  }
}

/** What is wrong with one tier, as sentences in the reader's language. `others` are the names of the event's other tiers. */
export function tierProblems(t: DraftTier, others: string[], zone: string): string[] {
  const e: string[] = []
  const name = t.name.trim()
  if (!name) e.push(tr('builder.tiers.nameRequired'))
  else if (others.some((o) => o.trim().toLowerCase() === name.toLowerCase())) e.push(tr('builder.errors.tierNamesUnique'))
  if (t.groupSize < 1 || t.capacity < 1) e.push(tr('orgEvents.tier.err.minOne'))
  if (t.sold > 0 && t.capacity < t.sold) e.push(trn('orgEvents.tier.err.belowSold', t.sold))
  if (t.minPerOrder > t.maxPerOrder) e.push(tr('orgEvents.tier.err.minAboveMax'))
  if (t.maxPerOrder > t.capacity) e.push(tr('orgEvents.tier.err.maxAboveCapacity'))
  const from = salesInstant(t.salesStartDate, t.salesStartTime, zone), to = salesInstant(t.salesEndDate, t.salesEndTime, zone)
  if (from && to && to <= from) e.push(tr('orgEvents.tier.err.salesWindow'))
  return e
}

/** Every problem across a set of tiers, each prefixed with its tier's name. */
export function tiersProblems(tiers: DraftTier[], zone: string): string[] {
  const e: string[] = []
  tiers.forEach((t, i) => {
    const others = tiers.filter((_, j) => j !== i).map((x) => x.name)
    for (const p of tierProblems(t, others, zone)) e.push(t.name.trim() ? `${t.name.trim()}: ${p}` : p)
  })
  return [...new Set(e)]
}
