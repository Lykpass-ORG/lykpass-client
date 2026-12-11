import type { AuditPage } from '~/composables/useAudit'
import type { ApiAuditEntry, AuditQuery } from '~/utils/api'

const EXPORT_CAP = 5000

/**
 * The list behind an audit trail screen: loads the first page whenever the filters change (an answer
 * for filters no longer shown is dropped), loads older pages as the reader reaches the end, keeps
 * which entries are open, and downloads the filtered trail as CSV.
 */
export function useAuditTrail(opts: {
  read: (q: AuditQuery, cursor?: string | null, limit?: number) => Promise<AuditPage>
  query: () => AuditQuery
  /** Load only while this is true (the reader may see this trail); reloads when `watchKey` changes. */
  enabled: () => boolean
  watchKey: () => unknown
}) {
  const { t } = useI18n()
  const toast = useToast()
  const f = useAuditFormat()
  const fail = (e: unknown) => toast.push(isApiError(e) && e.message ? e.message : t('audit.loadError'), { tone: 'bad' })

  const entries = ref<ApiAuditEntry[] | null>(null)
  const next = ref<string | null>(null)
  const failed = ref(false)
  const loadingMore = ref(false)
  const open = ref(new Set<string>())
  const toggle = (id: string) => { const s = new Set(open.value); if (s.has(id)) s.delete(id); else s.add(id); open.value = s }

  let generation = 0
  const load = async () => {
    const mine = ++generation
    failed.value = false
    entries.value = null
    next.value = null
    open.value = new Set()
    try {
      const res = await opts.read(opts.query())
      if (mine !== generation) return // the filters changed while this was loading
      entries.value = res.items
      next.value = res.next
    } catch { if (mine === generation) failed.value = true }
  }
  const more = async () => {
    if (!next.value || loadingMore.value || !entries.value) return
    loadingMore.value = true
    const mine = generation
    try {
      const res = await opts.read(opts.query(), next.value)
      if (mine !== generation) return
      entries.value = [...entries.value, ...res.items]
      next.value = res.next
    } catch (e) { fail(e) } finally { loadingMore.value = false }
  }
  watch([opts.watchKey, opts.enabled], () => { if (opts.enabled()) void load() }, { immediate: true, deep: true })

  // Older pages load by themselves as the reader nears the end; the button stays for keyboards.
  const sentinel = ref<HTMLElement | null>(null)
  let observer: IntersectionObserver | null = null
  onMounted(() => {
    observer = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) void more() }, { rootMargin: '400px' })
    watch(sentinel, (el, old) => { if (old) observer?.unobserve(old); if (el) observer?.observe(el) }, { immediate: true })
  })
  onBeforeUnmount(() => observer?.disconnect())

  const days = computed(() => f.byDay(entries.value ?? []))

  const exporting = ref(false)
  const exportCsv = async (name: string, extra: Parameters<typeof f.downloadCsv>[2] = []) => {
    if (exporting.value) return
    exporting.value = true
    try {
      const rows: ApiAuditEntry[] = []
      let cursor: string | null = null
      do {
        const res = await opts.read(opts.query(), cursor, 100)
        rows.push(...res.items)
        cursor = res.next
      } while (cursor && rows.length < EXPORT_CAP)
      f.downloadCsv(rows, name, extra)
      toast.push(t(cursor ? 'audit.exportCap' : 'audit.exported', { n: fmtNumber(rows.length) }))
    } catch (e) { fail(e) } finally { exporting.value = false }
  }

  return { entries, next, failed, loadingMore, open, toggle, load, more, sentinel, days, exporting, exportCsv }
}
