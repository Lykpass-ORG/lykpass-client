import { getEvent, setCatalogue } from '~/data/events'
import type { ApiEvent } from '~/utils/api'
import { toLykEvent } from '~/utils/eventsApi'

/**
 * Fill the event catalogue from the API before the first page renders. The server reads it (cached
 * briefly, per language) and hands it to the browser in the payload, so both render the same events.
 * A page the server doesn't render (ssr: false) reads it in the browser instead. If the API can't be
 * reached the catalogue is empty and the next visit tries again.
 *
 * The API answers each event's texts translated into the language asked for, and switching language
 * does not reload the app: the catalogue is read again in the new language whenever it changes.
 */
export default defineNuxtPlugin({
  name: 'events',
  async setup(nuxt) {
    const store = useEvents()
    const seed = useState<ApiEvent[] | null>('event-catalogue', () => null)
    if (seed.value === null) {
      try { seed.value = await store.readCatalogue() } catch { seed.value = null }
    }
    setCatalogue((seed.value ?? []).map(toLykEvent))

    if (import.meta.client) {
      const language = () => String(unref(nuxt.$i18n?.locale) ?? 'en')
      watch(language, async (now) => {
        try {
          const list = await store.readCatalogue()
          if (now !== language()) return // switched again while this was on its way
          // Replace each event with its text in the new language. What the catalogue holds beyond these
          // (an unlisted event, an organizer's notes on this device) stays; its own page reads it again.
          for (const a of list) store.keep(a, getEvent(a.slug))
        } catch { /* the catalogue we have stays; pages read their own lists in the new language */ }
      })
    }
  },
})
