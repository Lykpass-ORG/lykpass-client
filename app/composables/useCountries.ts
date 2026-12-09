import type { ApiCountry } from '~/utils/api'

// The countries LykPass is open in (GET /countries). The API serves the list from its own cache, and it
// changes a few times a year, so one request is shared by every picker and kept for the visit; after an
// hour the next picker to open asks again. A failed request is never kept: the next open retries.
const FRESH_MS = 60 * 60 * 1000
let inflight: Promise<void> | null = null

export function useCountries() {
  const api = useApi()
  const state = useState('supported-countries', () => ({ list: null as ApiCountry[] | null, at: 0, failed: false }))
  const load = (force = false): Promise<void> => {
    if (!import.meta.client) return Promise.resolve()
    if (!force && state.value.list && Date.now() - state.value.at < FRESH_MS) return Promise.resolve()
    inflight ??= (async () => {
      state.value.failed = false
      try {
        state.value.list = (await api.get<ApiCountry[]>('/countries')).data ?? []
        state.value.at = Date.now()
      } catch {
        // A list fetched earlier stays usable; only an empty picker reports the failure.
        state.value.failed = !state.value.list
      } finally { inflight = null }
    })()
    return inflight
  }
  return {
    countries: computed(() => state.value.list),
    loading: computed(() => !state.value.list && !state.value.failed),
    failed: computed(() => state.value.failed),
    load,
  }
}
