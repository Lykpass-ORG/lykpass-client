import type { MyEventSummary } from '~/composables/useMyEvents'

type Status = 'loading' | 'ready' | 'error'
let inflight: Promise<void> | null = null
let inflightFor = ''
let watching = false

/**
 * The organizer's events in numbers, added up by the API over all of them (GET
 * /organizers/me/events/summary, cached there). One answer shared by the dashboard, the bell and Boris:
 * read when first asked for, again when the organizer changes, and again after a change made here.
 * `load` asks again (cheap: the API answers from its cache) and keeps what is shown meanwhile.
 */
export function useEventSummary() {
  const store = useMyEvents()
  const orgId = store.orgId
  const state = useState<{ orgId: string | null; data: MyEventSummary | null; status: Status }>('my-events-summary', () => ({ orgId: null, data: null, status: 'loading' }))

  const load = (): Promise<void> => {
    const id = orgId.value
    if (!import.meta.client || !id) return Promise.resolve()
    const key = `${id}:${store.revision.value}`
    if (inflight && inflightFor === key) return inflight
    if (state.value.orgId !== id) state.value = { orgId: id, data: null, status: 'loading' }
    else if (!state.value.data) state.value = { ...state.value, status: 'loading' }
    const mine = () => inflightFor === key && orgId.value === id
    inflightFor = key
    const reading = store.readSummary()
      .then((data) => { if (mine()) state.value = { orgId: id, data, status: 'ready' } })
      .catch(() => { if (mine()) state.value = { ...state.value, status: state.value.data ? 'ready' : 'error' } })
      .finally(() => { if (inflight === reading) inflight = null })
    inflight = reading
    return reading
  }

  if (import.meta.client && !watching) {
    watching = true
    effectScope(true).run(() => watch([orgId, store.revision], () => { void load() }, { immediate: true }))
  }

  const summary = computed(() => (state.value.orgId === orgId.value ? state.value.data : null))
  const status = computed<Status>(() => (state.value.orgId === orgId.value ? state.value.status : 'loading'))
  return { summary, status, load }
}
