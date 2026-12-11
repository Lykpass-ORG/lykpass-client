import type { Ref } from 'vue'

/**
 * A list the API serves a page at a time by cursor, shown as numbered pages. The API never counts,
 * so the pages known are those read so far plus the next one when it said there is more. A page is
 * read the first time it is opened and kept, so going back is instant. `load` starts over (new
 * filters); an answer for a list no longer shown is dropped.
 */
export function useCursorPages<T>(read: (cursor: string | null) => Promise<{ items: T[]; next: string | null }>) {
  const toast = useToast()
  const { t } = useI18n()
  const pagesRead = ref<T[][] | null>(null) as Ref<T[][] | null>
  const after = ref<string | null>(null)
  const page = ref(1)
  const failed = ref(false)
  const turning = ref(false)
  let generation = 0

  const items = computed(() => (pagesRead.value ? pagesRead.value[page.value - 1] ?? [] : null))
  const pages = computed(() => (pagesRead.value?.length ?? 0) + (after.value ? 1 : 0))
  const last = computed(() => !!pagesRead.value && page.value === pagesRead.value.length && !after.value)

  /** Read the first page again. `quiet` keeps what is shown until the answer is in (a live update). */
  const load = async (opts: { quiet?: boolean } = {}) => {
    const mine = ++generation
    failed.value = false
    turning.value = false
    if (!opts.quiet) { pagesRead.value = null; after.value = null; page.value = 1 }
    try {
      const res = await read(null)
      if (mine !== generation) return
      pagesRead.value = [res.items]
      after.value = res.next
      page.value = 1
    } catch { if (mine === generation && !opts.quiet) failed.value = true }
  }
  /** Show page `n`: at once if it was read before, else read it first (only the next unread one). */
  const go = async (n: number) => {
    if (!pagesRead.value || turning.value || n < 1 || n === page.value) return
    if (n <= pagesRead.value.length) { page.value = n; return }
    if (n !== pagesRead.value.length + 1 || !after.value) return
    turning.value = true
    const mine = generation
    try {
      const res = await read(after.value)
      if (mine !== generation) return
      pagesRead.value = [...pagesRead.value, res.items]
      after.value = res.next
      page.value = n
    } catch (e) {
      if (mine === generation) toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
    } finally { if (mine === generation) turning.value = false }
  }

  return { items, page, pages, last, failed, turning, load, go }
}
