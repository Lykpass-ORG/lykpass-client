import { getEvent } from '~/data/events'
import type { ApiEnvelope, ApiEvent } from '~/utils/api'
import { ApiError } from '~/utils/api'

/**
 * Saved events. Signed out, they are slugs kept on this device (`useSaved`, mirrored to localStorage by
 * plugins/persist.client.ts). Signed in, they live in the account (PUT / DELETE /events/{id}/save) and
 * `useSavedIds` holds their ids so every heart agrees. On sign-in the device's list is moved into the
 * account once (plugins/saved.client.ts).
 */
export const useSaved = () => useState<string[]>('saved', () => [])
/** Ids of the events saved in the account; empty while signed out. */
export const useSavedIds = () => useState<string[]>('saved-ids', () => [])

/** Pages of 100 read to know which hearts to fill. Someone with more saved events still sees them all on /saved. */
const ID_PAGES = 10
// One sync at a time, however many components ask.
let syncing: Promise<void> | null = null
// The offer to sign in is made once per visit, not at every heart.
let offered = false

export function useSavedEvents() {
  const device = useSaved()
  const ids = useSavedIds()
  const auth = useAuth()
  const api = useApi()
  const toast = useToast()
  const router = useRouter()

  const isSaved = (e: { id: string; slug: string }) => (auth.signedIn.value ? ids.value.includes(e.id) : device.value.includes(e.slug))
  /** For a heart, in a component's setup: stays false until the page has hydrated, as the server can't know what was saved. */
  const savedState = (event: () => { id: string; slug: string } | null | undefined) => {
    const mounted = ref(false)
    onMounted(() => { mounted.value = true })
    return computed(() => { const e = event(); return mounted.value && !!e && isSaved(e) })
  }

  const offerSignIn = () => {
    if (offered) return
    offered = true
    const next = router.currentRoute.value.fullPath
    toast.push(tr('discover.saved.offer.toast'), { action: { label: tr('discover.saved.offer.cta'), run: () => { void navigateTo({ path: localize('/auth/login'), query: { as: 'attendee', next } }) } } })
  }

  /** Save or un-save. In the account it shows at once and is put back, with a message, if the API refuses. */
  const toggle = async (e: { id: string; slug: string }) => {
    if (!auth.signedIn.value) {
      const had = device.value.includes(e.slug)
      device.value = had ? device.value.filter((s) => s !== e.slug) : [...device.value, e.slug]
      if (!had) offerSignIn()
      return
    }
    const had = ids.value.includes(e.id)
    ids.value = had ? ids.value.filter((i) => i !== e.id) : [...ids.value, e.id]
    try {
      if (had) await api.del(`/events/${e.id}/save`)
      else await api.put(`/events/${e.id}/save`)
    } catch {
      ids.value = had ? [...ids.value.filter((i) => i !== e.id), e.id] : ids.value.filter((i) => i !== e.id)
      toast.push(tr(had ? 'discover.saved.failed.unsave' : 'discover.saved.failed.save'), { tone: 'bad' })
    }
  }

  /** Move what was saved on this device into the account. A slug stays on the device only if the API couldn't be reached. */
  const mergeDevice = async () => {
    const left: string[] = []
    for (const slug of device.value) {
      try {
        const id = getEvent(slug)?.id ?? (await api.get<ApiEvent>(`/events/${encodeURIComponent(slug)}`)).data.id
        await api.put(`/events/${id}/save`)
      } catch (err) {
        // Gone (deleted, back to a draft): nothing to keep. Anything else: try again at the next sign-in.
        if (!(err instanceof ApiError && (err.status === 404 || err.status === 422))) left.push(slug)
      }
    }
    device.value = left
  }

  const readIds = async () => {
    const out: string[] = []
    let cursor: string | null = null
    for (let page = 0; page < ID_PAGES; page++) {
      const res: ApiEnvelope<ApiEvent[]> = await api.get<ApiEvent[]>(`/events/saved?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, true)
      out.push(...res.data.map((e) => e.id))
      cursor = res.meta.pagination?.next_cursor ?? null
      if (!cursor) break
    }
    return out
  }

  /** After sign-in: merge the device's list, then read the account's. After sign-out: forget the account's. */
  const sync = (): Promise<void> => {
    if (!auth.signedIn.value) { ids.value = []; return Promise.resolve() }
    syncing ??= (async () => {
      try {
        if (device.value.length) await mergeDevice()
        ids.value = await readIds()
      } catch { /* hearts fill in at the next page load; /saved reads the list itself and reports its own errors */ }
    })().finally(() => { syncing = null })
    return syncing
  }

  return { isSaved, savedState, toggle, sync }
}
