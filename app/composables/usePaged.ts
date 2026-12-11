import type { Ref } from 'vue'

/**
 * One page of a list at a time. The page number returns to 1 whenever one of `resetOn` changes
 * (a filter, a search) and is pulled back when the list shrinks under it (the last row of the last
 * page was deleted). With `query`, the page lives in the address (`?page=3`), so a reload, the back
 * button and a shared link all land on the same page.
 */
export function usePaged<T>(list: Ref<T[]>, perPage: number, opts: { query?: string; resetOn?: Ref<unknown>[] } = {}) {
  const route = useRoute()
  const router = useRouter()
  const fromQuery = () => Math.max(1, Math.floor(Number(opts.query ? route.query[opts.query] : 1)) || 1)
  const wanted = ref(fromQuery())
  const total = computed(() => list.value.length)
  const pages = computed(() => Math.max(1, Math.ceil(total.value / perPage)))
  const page = computed({
    get: () => Math.min(wanted.value, pages.value),
    set: (n: number) => { wanted.value = Math.min(Math.max(1, Math.round(n) || 1), pages.value) },
  })
  const rows = computed(() => list.value.slice((page.value - 1) * perPage, page.value * perPage))
  if (opts.resetOn?.length) watch(opts.resetOn, () => { wanted.value = 1 })
  if (opts.query) {
    const key = opts.query
    watch(page, (n) => {
      if (fromQuery() === n) return
      const query = { ...route.query }
      if (n > 1) query[key] = String(n)
      else delete query[key]
      void router.replace({ query })
    })
    watch(() => route.query[key], () => { wanted.value = fromQuery() })
  }
  return { page, pages, rows, total, perPage }
}
