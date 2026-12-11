import { events, getEvent, setCatalogue, upsertEvent } from '~/data/events'
import type { LykEvent } from '~/types'
import type { ApiEnvelope, ApiEvent, ApiEventUpdate } from '~/utils/api'
import { toEventInput, toEventUpdate, toLykEvent, toMinor, type NewEvent } from '~/utils/eventsApi'

/** Pages of 100 read when the app starts. The catalogue is small for now; past this, pages should ask the API. */
const CATALOGUE_PAGES = 5
/** The server reuses one read of the catalogue for this long, so every page view doesn't call the API. */
const SERVER_TTL_MS = 30_000
let serverCache: { at: number; list: ApiEvent[] } | null = null

/** Events from the API: reading the catalogue, and an organizer's changes (each saved by the API first). */
export function useEvents() {
  const api = useApi()

  const readCatalogue = async (): Promise<ApiEvent[]> => {
    if (import.meta.server && serverCache && Date.now() - serverCache.at < SERVER_TTL_MS) return serverCache.list
    const list: ApiEvent[] = []
    let cursor: string | null = null
    for (let page = 0; page < CATALOGUE_PAGES; page++) {
      const res: ApiEnvelope<ApiEvent[]> = await api.get<ApiEvent[]>(`/events?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`)
      list.push(...res.data)
      cursor = res.meta.pagination?.next_cursor ?? null
      if (!cursor) break
    }
    if (import.meta.server) serverCache = { at: Date.now(), list }
    return list
  }

  /** One event, read from the API when it isn't in the catalogue yet (a link to a brand-new event). */
  const fetchEvent = async (slug: string): Promise<ApiEvent | null> => {
    try { return (await api.get<ApiEvent>(`/events/${encodeURIComponent(slug)}`)).data } catch { return null }
  }

  const keep = (a: ApiEvent, local?: LykEvent) => {
    const next = toLykEvent(a)
    if (local?.moderation) next.moderation = local.moderation // moderation notes live on this device for now
    return upsertEvent(next)
  }

  /** Publish a new event for the organizer being worked in. Prices are in major units of `currency`. */
  const create = async (e: NewEvent, currency: string) =>
    keep((await api.post<ApiEvent>('/organizers/me/events', toEventInput(e, currency), true)).data)

  /** Save an edit. Only what the API stores is sent; the event is replaced with what it answers. */
  const update = async (slug: string, patch: Partial<LykEvent>) => {
    const e = getEvent(slug)
    if (!e) return
    if (patch.moderation !== undefined) e.moderation = patch.moderation
    const body: ApiEventUpdate = toEventUpdate(patch)
    if (!Object.keys(body).length) return e
    return keep((await api.patch<ApiEvent>(`/organizers/me/events/${e.id}`, body)).data, e)
  }

  /** Change ticket tiers: a new price (new sales only) and/or more capacity. */
  const updateTiers = async (slug: string, edits: Record<string, { price?: number; capacityAdd?: number }>) => {
    let e = getEvent(slug)
    if (!e) return
    for (const [id, ed] of Object.entries(edits)) {
      const tier = e.tiers.find((x) => x.id === id)
      if (!tier) continue
      const body: { price?: number; capacity?: number } = {}
      if (ed.price !== undefined) body.price = toMinor(Math.max(0, ed.price), e.currency)
      if (ed.capacityAdd) body.capacity = tier.capacity + ed.capacityAdd
      if (!Object.keys(body).length) continue
      e = keep((await api.patch<ApiEvent>(`/organizers/me/events/${e.id}/tiers/${id}`, body)).data, e)
    }
    return e
  }

  const cancel = async (slug: string) => {
    const e = getEvent(slug)
    if (!e) return
    return keep((await api.post<ApiEvent>(`/organizers/me/events/${e.id}/cancel`, undefined, true)).data, e)
  }

  return { events, readCatalogue, setCatalogue, fetchEvent, keep, create, update, updateTiers, cancel }
}
