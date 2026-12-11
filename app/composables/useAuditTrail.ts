import type { AuditPage } from '~/composables/useAudit'
import type { ApiAuditEntry, AuditQuery } from '~/utils/api'

const EXPORT_CAP = 5000
/** Entries on one page of a trail. */
export const AUDIT_PER_PAGE = 25

/**
 * The list behind an audit trail screen, one page at a time: loads the first page whenever the
 * filters change (an answer for filters no longer shown is dropped), reads a page the first time the
 * reader turns to it and keeps it, so going back is instant. The API pages by cursor and never
 * counts, so the trail knows the pages it has read plus whether one more exists. It also keeps which
 * entries are open, and downloads the filtered trail as CSV.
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

  /** Pages read so far, and the cursor for the one after the last (null: that was the end). */
  const read = ref<ApiAuditEntry[][] | null>(null)
  const after = ref<string | null>(null)
  const page = ref(1)
  const failed = ref(false)
  const turning = ref(false)
  const open = ref(new Set<string>())
  const toggle = (id: string) => { const s = new Set(open.value); if (s.has(id)) s.delete(id); else s.add(id); open.value = s }

  const entries = computed(() => (read.value ? read.value[page.value - 1] ?? [] : null))
  /** Pages known to exist: those read, and the next one if the API said there is more. */
  const pages = computed(() => (read.value?.length ?? 0) + (after.value ? 1 : 0))
  /** Every entry read so far, on any page (for filters built from what has been seen). */
  const seen = computed(() => read.value?.flat() ?? null)

  let generation = 0
  const load = async () => {
    const mine = ++generation
    failed.value = false
    turning.value = false
    read.value = null
    after.value = null
    page.value = 1
    open.value = new Set()
    try {
      const res = await opts.read(opts.query(), null, AUDIT_PER_PAGE)
      if (mine !== generation) return // the filters changed while this was loading
      read.value = [res.items]
      after.value = res.next
    } catch { if (mine === generation) failed.value = true }
  }
  /** Show page `n`: at once if it was read before, else read it first (only the next unread one). */
  const go = async (n: number) => {
    if (!read.value || turning.value || n < 1 || n === page.value) return
    if (n <= read.value.length) { page.value = n; open.value = new Set(); return }
    if (n !== read.value.length + 1 || !after.value) return
    turning.value = true
    const mine = generation
    try {
      const res = await opts.read(opts.query(), after.value, AUDIT_PER_PAGE)
      if (mine !== generation) return
      read.value = [...read.value, res.items]
      after.value = res.next
      page.value = n
      open.value = new Set()
    } catch (e) { if (mine === generation) fail(e) } finally { if (mine === generation) turning.value = false }
  }
  watch([opts.watchKey, opts.enabled], () => { if (opts.enabled()) void load() }, { immediate: true, deep: true })

  const days = computed(() => f.byDay(entries.value ?? []))
  /** This is the last page there is. */
  const last = computed(() => !!read.value && page.value === read.value.length && !after.value)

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

  return { entries, seen, page, pages, last, turning, failed, open, toggle, load, go, days, exporting, exportCsv }
}
