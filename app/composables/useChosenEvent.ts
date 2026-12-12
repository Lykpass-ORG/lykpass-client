import type { LykEvent } from '~/types'
import type { MyEventsQuery } from '~/composables/useMyEvents'

/** What an organizer page about one event may pick from: events people can see or hold tickets for. */
export const PICKABLE: NonNullable<MyEventsQuery['status']> = ['PUBLISHED', 'CANCELLED']

/**
 * The event an organizer page is about, picked with <OrgEventPicker>. It is kept in the address
 * (`?event=<slug>`), so a reload or a shared link opens the same one. With none named, it is the
 * event on now or next (what an organizer most likely came for), else the one that ended last.
 * Everything is asked of the API (GET /organizers/me/events with `slug=` or `when=`), never worked
 * out from a list in the browser. `online` keeps to online and hybrid events (the stream page).
 *
 * `status`: `loading` until the first answer, `empty` when the organizer has no such event, `error`
 * when it could not be read (`retry` asks again).
 */
export function useChosenEvent(opts: { online?: boolean } = {}) {
  const route = useRoute()
  const router = useRouter()
  const store = useMyEvents()
  const orgId = useCurrentOrganizerId()
  const base = (): MyEventsQuery => ({ status: PICKABLE, online: opts.online, limit: 1 })

  const slug = ref(String(route.query.event ?? ''))
  const picked = shallowRef<LykEvent | null>(null)
  const status = ref<'loading' | 'ready' | 'empty' | 'error'>('loading')
  // The address names the event shown from the start, also when it was picked for them.
  watch(slug, (s) => { if (s && route.query.event !== s) void router.replace({ query: { ...route.query, event: s } }) })

  const bySlug = async (s: string) => (await store.readPage({ ...base(), slug: s })).items[0] ?? null
  const likely = async () => (await store.readPage({ ...base(), when: 'UPCOMING' })).items[0] ?? (await store.readPage({ ...base(), when: 'PAST' })).items[0] ?? null
  let run = 0
  const resolve = async () => {
    const mine = ++run
    status.value = 'loading'
    try {
      const e = (slug.value ? await bySlug(slug.value) : null) ?? (await likely())
      if (mine !== run) return
      picked.value = e
      if (e) slug.value = e.slug
      status.value = e ? 'ready' : 'empty'
    } catch {
      if (mine === run) status.value = 'error'
    }
  }
  watch(orgId, (id, old) => {
    if (!id) return
    if (old && old !== id) slug.value = ''
    void resolve()
  }, { immediate: true })

  // The address names another one while the page is open (a link from the search): that one is opened.
  const path = route.path
  watch(() => route.query.event, (s) => {
    if (typeof s !== 'string' || !s || s === slug.value || route.path !== path) return
    slug.value = s
    void resolve()
  })

  /** The picker chose one: shown at once, no second read. */
  const pick = (e: LykEvent) => { picked.value = e; slug.value = e.slug; status.value = 'ready' }
  // Kept current when it is changed elsewhere on the page (sold counts, a pause, a cancellation).
  const ev = computed(() => (picked.value ? store.byId(picked.value.id) ?? picked.value : undefined))
  return { slug, ev, pick, status, retry: resolve }
}
