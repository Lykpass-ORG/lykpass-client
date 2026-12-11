import { events, setCatalogue, upsertEvent } from '~/data/events'
import type { LykEvent } from '~/types'
import type { ApiEnvelope, ApiEvent } from '~/utils/api'
import { ApiError } from '~/utils/api'

/** Pages of 100 read when the app starts. The catalogue is small for now; past this, pages should ask the API. */
const CATALOGUE_PAGES = 5
/** The server reuses one read of the catalogue for this long, so every page view doesn't call the API. */
const SERVER_TTL_MS = 30_000
// One entry per language: the API answers an event's texts translated into the language asked for.
const serverCache = new Map<string, { at: number; list: ApiEvent[] }>()
const upcomingCache = new Map<string, { at: number; list: ApiEvent[] }>()
const fresh = (c?: { at: number; list: ApiEvent[] }) => (c && Date.now() - c.at < SERVER_TTL_MS ? c.list : null)

/** The public catalogue, read from the API. An organizer's own events and every change to them: useMyEvents. */
export function useEvents() {
  const api = useApi()
  const nuxt = useNuxtApp()
  /** The language of the page: what the API translates the events' texts into. */
  const lang = () => String(unref(nuxt.$i18n?.locale) ?? 'en')

  const readCatalogue = async (): Promise<ApiEvent[]> => {
    const language = lang()
    const cached = import.meta.server ? fresh(serverCache.get(language)) : null
    if (cached) return cached
    const list: ApiEvent[] = []
    let cursor: string | null = null
    for (let page = 0; page < CATALOGUE_PAGES; page++) {
      const res: ApiEnvelope<ApiEvent[]> = await api.get<ApiEvent[]>(`/events?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`)
      list.push(...res.data)
      cursor = res.meta.pagination?.next_cursor ?? null
      if (!cursor) break
    }
    if (import.meta.server) serverCache.set(language, { at: Date.now(), list })
    return list
  }

  /**
   * One event by its link, read from the API when it isn't in the catalogue (an unlisted event, a
   * brand-new one). Null when there is no such event; any other failure throws, so a page can offer Retry.
   * The texts come translated into the page's language; `original` asks for them as the organizer wrote them.
   */
  const fetchEvent = async (slug: string, original = false): Promise<ApiEvent | null> => {
    try { return (await api.get<ApiEvent>(`/events/${encodeURIComponent(slug)}${original ? '?original=true' : ''}`)).data } catch (e) {
      // 422: a slug the API's own pattern refuses, so no event can have it.
      if (e instanceof ApiError && (e.status === 404 || e.status === 422)) return null
      throw e
    }
  }

  /** The next events to happen, soonest first, for the home page. The server reuses one read briefly. */
  const readUpcoming = async (): Promise<ApiEvent[]> => {
    const language = lang()
    const cached = import.meta.server ? fresh(upcomingCache.get(language)) : null
    if (cached) return cached
    const list = (await api.get<ApiEvent[]>('/events?upcoming=true&limit=24')).data
    if (import.meta.server) upcomingCache.set(language, { at: Date.now(), list })
    return list
  }

  const keep = (a: ApiEvent, local?: LykEvent) => {
    const next = toLykEvent(a)
    if (local?.moderation) next.moderation = local.moderation // moderation notes live on this device for now
    return upsertEvent(next)
  }

  return { events, readCatalogue, readUpcoming, setCatalogue, fetchEvent, keep }
}
