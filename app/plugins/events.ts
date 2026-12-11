import { setCatalogue } from '~/data/events'
import type { ApiEvent } from '~/utils/api'
import { toLykEvent } from '~/utils/eventsApi'

/**
 * Fill the event catalogue from the API before the first page renders. The server reads it (cached
 * briefly) and hands it to the browser in the payload, so both render the same events. A page the
 * server doesn't render (ssr: false) reads it in the browser instead. If the API can't be reached the
 * catalogue is empty and the next visit tries again.
 */
export default defineNuxtPlugin({
  name: 'events',
  async setup() {
    const seed = useState<ApiEvent[] | null>('event-catalogue', () => null)
    if (seed.value === null) {
      try { seed.value = await useEvents().readCatalogue() } catch { seed.value = null }
    }
    setCatalogue((seed.value ?? []).map(toLykEvent))
  },
})
