import { removeEvent, upsertEvent } from '~/data/events'
import type { LykEvent } from '~/types'
import type { ApiEnvelope, ApiEvent, ApiEventInput, ApiEventTierInput, ApiEventTierUpdate, ApiEventUpdate, ApiLineupPhoto, ApiUploadTicket } from '~/utils/api'
import type { DraftTier } from '~/composables/useCopilot'

/** `idle`: nothing asked for yet (signed out, or no organizer); `error`: the list could not be read. */
export type MyEventsStatus = 'idle' | 'loading' | 'ready' | 'error'
interface MyEventsState { orgId: string | null; list: LykEvent[]; status: MyEventsStatus; error: string }
/** What a change answers: the event as the API now has it, and the API's own message (already translated) for a toast. */
export interface EventChange { event: LykEvent; message: string }
/** One question for the organizer's own list (GET /organizers/me/events): every filter is applied by the API. */
export interface MyEventsQuery {
  /** One or several; none is every status. */
  status?: Array<'DRAFT' | 'PUBLISHED' | 'CANCELLED'>
  /** `UPCOMING` (not ended yet, soonest first) or `PAST` (ended, latest first). */
  when?: 'UPCOMING' | 'PAST'
  /** Online and hybrid events only (`true`) or in-person ones only (`false`). */
  online?: boolean
  /** Words to find; every word must match. */
  q?: string
  /** One event by its link. */
  slug?: string
  limit?: number
}
/** How many events each tab of the list holds, for the same search. */
export interface MyEventCounts { all: number; drafts: number; upcoming: number; past: number; cancelled: number }

const PAGE = 100
/** 20 pages of 100, for the dashboard and the manage pages. Lists people search or page (My events, the event pickers) ask the API for each page instead: readPage, counts. */
const MAX_PAGES = 20
const BASE = '/organizers/me/events'
// Only the latest read counts: switching organizer while one is in flight must not show the old one's events.
let run = 0
let inflight: Promise<void> | null = null
let watching = false
// The organizer being worked in, computed once outside any component so it stays live after the first page that asked is gone.
let sharedOrgId: ComputedRef<string | null> | null = null

/**
 * The events of the organizer being worked in, drafts included, in the organizer's own view (tickets
 * sold, hidden tiers, what is missing before publishing). Read from GET /organizers/me/events when the
 * dashboard opens and again whenever the organizer changes; every change is saved by the API first and
 * the event is then replaced with what it answers. Published, listed events are mirrored into the
 * public catalogue (data/events.ts) so the attendee pages show the change at once.
 *
 * Reads return `LykEvent`s; `events` is newest first. Changes throw the API's `ApiError` when refused.
 */
export function useMyEvents() {
  const api = useApi()
  if (import.meta.client && !sharedOrgId) effectScope(true).run(() => { sharedOrgId = useCurrentOrganizerId() })
  const orgId = sharedOrgId ?? useCurrentOrganizerId()
  const state = useState<MyEventsState>('my-events', () => ({ orgId: null, list: [], status: 'idle', error: '' }))
  /** Moves on each time one of the organizer's events is changed or deleted here: lists read from the API read again. */
  const revision = useState('my-events-rev', () => 0)

  const sort = (list: LykEvent[]) => [...list].sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime() || a.id.localeCompare(b.id))
  /** Keep the public catalogue in step: listed public events are in it, drafts and unlisted ones are not. */
  const mirror = (e: LykEvent) => { if (e.status === 'draft' || e.visibility === 'unlisted') removeEvent(e.id); else upsertEvent(toPublicEvent(e)) }
  const adopt = (a: ApiEvent): LykEvent => {
    const e = toLykEvent(a)
    if (e.organizer.id === state.value.orgId) state.value.list = sort([...state.value.list.filter((x) => x.id !== e.id), e])
    mirror(e)
    revision.value++
    return state.value.list.find((x) => x.id === e.id) ?? e
  }
  const changed = (res: ApiEnvelope<ApiEvent>): EventChange => ({ event: adopt(res.data), message: res.message })

  const search = (query: MyEventsQuery, cursor: string | null = null) => {
    const p = new URLSearchParams()
    for (const s of query.status ?? []) p.append('status', s)
    if (query.when) p.set('when', query.when)
    if (query.online !== undefined) p.set('online', String(query.online))
    const q = query.q?.trim()
    if (q) p.set('q', q.slice(0, 80))
    if (query.slug) p.set('slug', query.slug.slice(0, 120))
    p.set('limit', String(query.limit ?? 20))
    if (cursor) p.set('cursor', cursor)
    return p
  }
  /** One page of the organizer's events, searched, filtered, ordered and paged by the API (cached there). */
  const readPage = async (query: MyEventsQuery, cursor: string | null = null): Promise<{ items: LykEvent[]; next: string | null }> => {
    const res = await api.get<ApiEvent[]>(`${BASE}?${search(query, cursor)}`, true)
    return { items: res.data.map(toLykEvent), next: res.meta.pagination?.has_more ? res.meta.pagination.next_cursor ?? null : null }
  }
  /** How many events each tab holds, for the same words and format. */
  const counts = async (query: Pick<MyEventsQuery, 'q' | 'online'> = {}): Promise<MyEventCounts> => {
    const p = search({ ...query })
    p.delete('limit')
    return (await api.get<MyEventCounts>(`${BASE}/counts?${p}`, true)).data
  }

  /** Read every event of the organizer being worked in. Safe to call often: one read at a time, and none once loaded unless `force`. */
  const load = (force = false): Promise<void> => {
    if (!import.meta.client) return Promise.resolve()
    const id = orgId.value
    if (!id) { run++; state.value = { orgId: null, list: [], status: 'idle', error: '' }; return Promise.resolve() }
    if (state.value.orgId === id && !force) {
      if (state.value.status === 'ready') return Promise.resolve()
      if (state.value.status === 'loading' && inflight) return inflight
    }
    const mine = ++run
    const fresh = state.value.orgId !== id
    state.value = { orgId: id, list: fresh ? [] : state.value.list, status: 'loading', error: '' }
    inflight = (async () => {
      try {
        const list: LykEvent[] = []
        let cursor: string | null = null
        for (let page = 0; page < MAX_PAGES; page++) {
          const res: ApiEnvelope<ApiEvent[]> = await api.get<ApiEvent[]>(`${BASE}?limit=${PAGE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, true)
          if (mine !== run) return
          list.push(...res.data.map(toLykEvent))
          cursor = res.meta.pagination?.next_cursor ?? null
          if (!cursor) break
        }
        state.value = { orgId: id, list: sort(list), status: 'ready', error: '' }
      } catch (e) {
        if (mine !== run) return
        state.value = { ...state.value, status: 'error', error: isApiError(e) ? e.message : '' }
      }
    })()
    return inflight
  }

  // One watcher for the whole app, outside any component, so it outlives the page that first asked:
  // the list is read when the dashboard opens and again each time the organizer changes.
  if (import.meta.client && !watching) {
    watching = true
    effectScope(true).run(() => watch(orgId, () => { void load() }, { immediate: true }))
  }

  const events = computed(() => (state.value.orgId === orgId.value ? state.value.list : []))
  const status = computed<MyEventsStatus>(() => (state.value.orgId === orgId.value ? state.value.status : orgId.value ? 'loading' : 'idle'))
  /** True until the first read for this organizer has answered: show a skeleton, not an empty state. */
  const loading = computed(() => status.value === 'loading' && !events.value.length)
  const failed = computed(() => status.value === 'error')
  const error = computed(() => state.value.error)

  const byId = (id: string) => events.value.find((e) => e.id === id)
  /** By its link (the address of the manage page) or its id. */
  const find = (slugOrId: string) => events.value.find((e) => e.slug === slugOrId || e.id === slugOrId)
  /** Read one event again from the API (GET …/{id}), e.g. to refresh what was sold. */
  const refresh = async (id: string) => adopt((await api.get<ApiEvent>(`${BASE}/${id}`, true)).data)

  /** Create an event: a draft unless `body.publish` is true. */
  const create = async (body: ApiEventInput) => changed(await api.post<ApiEvent>(BASE, body, true))
  /** Change details (only the fields sent). `sales_paused` pauses or resumes sales. */
  const update = async (id: string, body: ApiEventUpdate) => changed(await api.patch<ApiEvent>(`${BASE}/${id}`, body))
  const post = async (id: string, action: 'publish' | 'unpublish' | 'duplicate' | 'cancel') => changed(await api.post<ApiEvent>(`${BASE}/${id}/${action}`, undefined, true))
  /** Make a draft public. Throws EVENT_NOT_READY (`data.missing`) or EVENT_STARTS_IN_PAST when it isn't ready. */
  const publish = (id: string) => post(id, 'publish')
  /** Back to a draft: only while no ticket is sold (EVENT_HAS_SALES). */
  const unpublish = (id: string) => post(id, 'unpublish')
  /** A new draft with the same details and tiers. The answer's `event` is the copy. */
  const duplicate = (id: string) => post(id, 'duplicate')
  /** Stop sales for good; the event stays visible as cancelled. */
  const cancel = (id: string) => post(id, 'cancel')
  const setSalesPaused = (id: string, paused: boolean) => update(id, { sales_paused: paused })
  /** Delete an event nobody holds a ticket for (EVENT_HAS_SALES otherwise). Answers the API's message. */
  const remove = async (id: string) => {
    const res = await api.del<null>(`${BASE}/${id}`)
    state.value.list = state.value.list.filter((e) => e.id !== id)
    removeEvent(id)
    revision.value++
    return res.message
  }

  /* ---- ticket tiers ---- */
  const addTier = async (id: string, body: ApiEventTierInput) => changed(await api.post<ApiEvent>(`${BASE}/${id}/tiers`, body, true))
  const updateTier = async (id: string, tierId: string, body: ApiEventTierUpdate) => changed(await api.patch<ApiEvent>(`${BASE}/${id}/tiers/${tierId}`, body))
  const removeTier = async (id: string, tierId: string) => changed(await api.del<ApiEvent>(`${BASE}/${id}/tiers/${tierId}`))
  /** Every tier id, in the new order. */
  const reorderTiers = async (id: string, tierIds: string[]) => changed(await api.put<ApiEvent>(`${BASE}/${id}/tiers/order`, { tier_ids: tierIds }))

  /**
   * Make the event's tiers match the ones being edited (the wizard's): remove what was removed, change
   * what changed, add what is new, then put them in order. Each draft tier gets its API id written back,
   * so a failure half-way is picked up where it stopped by the next call.
   */
  const syncTiers = async (id: string, drafts: DraftTier[], currency: string, zone: string): Promise<LykEvent | undefined> => {
    let e = byId(id) ?? (await refresh(id))
    const kept = new Set(drafts.map((d) => d.id).filter(Boolean))
    for (const old of e.tiers.filter((t) => !kept.has(t.id))) e = (await removeTier(id, old.id)).event
    for (const d of drafts) {
      const body = tierBody(d, currency, zone)
      const saved = d.id ? e.tiers.find((t) => t.id === d.id) : undefined
      if (saved) {
        const diff = changedFields(tierBody(tierFromEvent(saved, zone), currency, zone), body)
        if (Object.keys(diff).length) e = (await updateTier(id, saved.id, diff)).event
      } else {
        const before = new Set(e.tiers.map((t) => t.id))
        e = (await addTier(id, body)).event
        d.id = e.tiers.find((t) => !before.has(t.id))?.id
      }
    }
    const wanted = drafts.map((d) => d.id).filter((x): x is string => !!x)
    if (wanted.length === e.tiers.length && wanted.some((x, i) => e.tiers[i]?.id !== x)) e = (await reorderTiers(id, wanted)).event
    return e
  }

  /* ---- cover picture: ask for a signed form, send the file straight to storage, then confirm it ---- */
  const uploadCover = async (id: string, file: Blob, onProgress?: (fraction: number) => void, signal?: AbortSignal) => {
    const ticket = (await api.post<ApiUploadTicket>(`${BASE}/${id}/cover/uploads`, { content_type: file.type, size_bytes: file.size }, true)).data
    await sendToStorage(ticket, file, { onProgress, signal })
    return changed(await api.put<ApiEvent>(`${BASE}/${id}/cover`, { upload_id: ticket.upload_id }))
  }
  /** Back to one of our own pictures if one was chosen, else none. */
  const removeCover = async (id: string) => changed(await api.del<ApiEvent>(`${BASE}/${id}/cover`))

  /**
   * A picture of someone in the line-up: the same three steps, but it needs no event yet (the wizard
   * uploads before the draft exists). Answers the `key` to save with the person and the `url` to show.
   */
  const uploadLineupPhoto = async (file: Blob, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<ApiLineupPhoto> => {
    const ticket = (await api.post<ApiUploadTicket>(`${BASE}/lineup-photos/uploads`, { content_type: file.type, size_bytes: file.size }, true)).data
    await sendToStorage(ticket, file, { onProgress, signal })
    return (await api.post<ApiLineupPhoto>(`${BASE}/lineup-photos`, { upload_id: ticket.upload_id }, true)).data
  }

  return {
    uploadLineupPhoto, events, status, loading, failed, error, load, byId, find, refresh, readPage, counts, revision,
    create, update, publish, unpublish, duplicate, cancel, remove, setSalesPaused,
    addTier, updateTier, removeTier, reorderTiers, syncTiers, uploadCover, removeCover,
  }
}
