/**
 * A search box whose results the API finds: never filter a downloaded list in the browser. Bind `q` to the
 * field; `read` asks the API for the words typed, a moment after the typing stops. Only the answer to the
 * last question counts: an earlier one that arrives late is dropped.
 *
 * `results` is null while nothing is typed (show the usual list) and until the first answer is in. When the
 * words change, the results of the last answer stay, with `searching` true, so the list can fade instead of
 * jumping. Lists that load more pages (useCursorPages, the event picker) keep their own reading.
 */
export function useApiSearch<T>(read: (q: string) => Promise<T[]>, opts: { wait?: number; min?: number } = {}) {
  const { wait = 250, min = 1 } = opts
  const q = ref('')
  const words = computed(() => q.value.trim())
  /** There is something to look for. */
  const active = computed(() => words.value.length >= min)
  const results = shallowRef<T[] | null>(null)
  const searching = ref(false)
  const failed = ref(false)
  let run = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const ask = async () => {
    const mine = ++run
    clearTimeout(timer)
    failed.value = false
    searching.value = active.value
    if (!active.value) { results.value = null; return }
    try {
      const found = await read(words.value)
      if (mine === run) results.value = found
    } catch {
      if (mine === run) { results.value = null; failed.value = true }
    } finally {
      if (mine === run) searching.value = false
    }
  }
  // `sync`: from the first letter on, what is shown is known to be out of date.
  watch(words, () => {
    run++
    clearTimeout(timer)
    failed.value = false
    searching.value = active.value
    if (active.value) timer = setTimeout(ask, wait)
    else results.value = null
  }, { flush: 'sync' })
  onScopeDispose(() => { run++; clearTimeout(timer) })

  return {
    q, active, results, searching, failed,
    /** Ask again now: after a failure, or when what is searched changed. */
    ask,
    /** Enter was pressed: wait for the answer to what is typed. False when it changed meanwhile or failed. */
    settle: async () => {
      const asked = words.value
      if (searching.value) await ask()
      return asked === words.value && !failed.value && !searching.value
    },
  }
}
