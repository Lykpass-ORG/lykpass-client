import type { ApiEvent } from '~/utils/api'
import { getEvent } from '~/data/events'

/**
 * A list of events read from the API a page at a time: the first page with the page itself (on the
 * server too, unless `clientOnly`), the rest on "Load more" through the API's cursor. `source` is the
 * path with its filters ("/events?upcoming=true&city=Lagos"); when it changes the list starts again,
 * and while it is null nothing is read. Use for any list that must be right past the first page.
 */
export function useEventFeed(key: string, source: () => string | null, opts: { auth?: boolean; limit?: number; clientOnly?: boolean } = {}) {
  const api = useApi()
  const { keep } = useEvents()
  const limit = opts.limit ?? 24
  const read = async (path: string, cursor: string | null) => {
    const res = await api.get<ApiEvent[]>(`${path}${path.includes('?') ? '&' : '?'}limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, !!opts.auth)
    return { path: path as string | null, items: res.data, next: res.meta.pagination?.next_cursor ?? null }
  }
  // The API translates each event's texts into the page's language: a list read in one language is never shown in another.
  const nuxt = useNuxtApp()
  const lang = () => String(unref(nuxt.$i18n?.locale) ?? 'en')
  const first = useAsyncData(`${key}:${lang()}:${source() ?? ''}`, async () => { const path = source(); return path ? read(path, null) : { path, items: [] as ApiEvent[], next: null } },
    { watch: [source, lang], server: !opts.clientOnly, lazy: !!opts.clientOnly })

  const extra = ref<ApiEvent[]>([])
  // Where the next page starts. Worked out, not set in the watcher below: watchers don't run on the server,
  // and its page must already know there is more. `moved` is the cursor after the last "Load more".
  const moved = ref<{ next: string | null } | null>(null)
  const next = computed(() => (moved.value ? moved.value.next : first.data.value?.next ?? null))
  const loadingMore = ref(false)
  const moreFailed = ref(false)
  watch(first.data, () => { extra.value = []; moved.value = null; moreFailed.value = false })

  const loadMore = async () => {
    const path = source()
    const language = lang()
    if (!path || !next.value || loadingMore.value) return
    loadingMore.value = true
    moreFailed.value = false
    try {
      const page = await read(path, next.value)
      if (path !== source() || language !== lang()) return // the filters or the language changed while this page was on its way
      const seen = new Set([...(first.data.value?.items ?? []), ...extra.value].map((e) => e.id))
      extra.value = [...extra.value, ...page.items.filter((e) => !seen.has(e.id))]
      moved.value = { next: page.next }
    } catch { if (path === source()) moreFailed.value = true } finally { loadingMore.value = false }
  }

  const raw = computed(() => [...(first.data.value?.items ?? []), ...extra.value])
  const items = computed(() => raw.value.map(toLykEvent))
  // Opening one of these events then needs no second read. An organizer's own notes on it are kept.
  if (import.meta.client) watch(raw, (list) => { for (const a of list) keep(a, getEvent(a.slug)) }, { immediate: true })

  return {
    items,
    /** The first page is on its way: also before a client-only list has started, and from the moment the filters change. */
    pending: computed(() => first.status.value === 'pending' || first.status.value === 'idle' || (first.status.value === 'success' && (first.data.value?.path ?? null) !== source())),
    failed: computed(() => first.status.value === 'error'),
    hasMore: computed(() => !!next.value),
    loadingMore, moreFailed, loadMore,
    retry: () => first.refresh(),
    /** Await in a page's setup so the server renders the first page. */
    ready: first,
  }
}
