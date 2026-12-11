import { events, setCatalogue, upsertEvent } from '~/data/events'
import type { LykEvent } from '~/types'
import type { ApiEnvelope, ApiEvent } from '~/utils/api'
import { ApiError } from '~/utils/api'

/** Pages of 100 read when the app starts. The catalogue is small for now; past this, pages should ask the API. */
const CATALOGUE_PAGES = 5
/** The server reuses one read of the catalogue for this long, so every page view doesn't call the API. */
const SERVER_TTL_MS = 30_000
let serverCache: { at: number; list: ApiEvent[] } | null = null
let upcomingCache: { at: number; list: ApiEvent[] } | null = null

/** The public catalogue, read from the API. An organizer's own events and every change to them: useMyEvents. */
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

  /**
   * One event by its link, read from the API when it isn't in the catalogue (an unlisted event, a
   * brand-new one). Null when there is no such event; any other failure throws, so a page can offer Retry.
   */
  const fetchEvent = async (slug: string): Promise<ApiEvent | null> => {
    try { return (await api.get<ApiEvent>(`/events/${encodeURIComponent(slug)}`)).data } catch (e) {
      // 422: a slug the API's own pattern refuses, so no event can have it.
      if (e instanceof ApiError && (e.status === 404 || e.status === 422)) return null
      throw e
    }
  }

  /** The next events to happen, soonest first, for the home page. The server reuses one read briefly. */
  const readUpcoming = async (): Promise<ApiEvent[]> => {
    if (import.meta.server && upcomingCache && Date.now() - upcomingCache.at < SERVER_TTL_MS) return upcomingCache.list
    const list = (await api.get<ApiEvent[]>('/events?upcoming=true&limit=24')).data
    if (import.meta.server) upcomingCache = { at: Date.now(), list }
    return list
  }

  const keep = (a: ApiEvent, local?: LykEvent) => {
    const next = toLykEvent(a)
    if (local?.moderation) next.moderation = local.moderation // moderation notes live on this device for now
    return upsertEvent(next)
  }

  return { events, readCatalogue, readUpcoming, setCatalogue, fetchEvent, keep }
}
