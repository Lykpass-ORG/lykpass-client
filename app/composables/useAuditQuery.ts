import { auditPeriods, type AuditPeriod } from '~/composables/useAuditFormat'
import type { AuditCategory, AuditQuery } from '~/utils/api'

/**
 * An audit trail's filters, kept in the address so a filtered view can be shared, bookmarked and
 * survives a reload. Names ride along with ids (`person_name`, `organizer_name`, `name`) only to label
 * the chips; the API is asked by id.
 */
export function useAuditQuery() {
  const route = useRoute()
  const router = useRouter()
  const f = useAuditFormat()
  const q = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : '')

  const category = computed(() => q('category') as AuditCategory | '')
  const person = computed(() => q('person'))
  const personName = computed(() => q('person_name'))
  const organizer = computed(() => q('organizer'))
  const organizerName = computed(() => q('organizer_name'))
  const subjectType = computed(() => q('subject_type'))
  const subject = computed(() => q('subject'))
  const subjectName = computed(() => q('name'))
  const period = computed<AuditPeriod>(() => (auditPeriods.includes(q('period') as AuditPeriod) ? (q('period') as AuditPeriod) : 'any'))
  const important = computed(() => q('important') === '1')

  const set = (patch: Record<string, string | null>) => {
    const query: Record<string, string> = {}
    for (const [k, v] of Object.entries({ ...route.query, ...patch })) if (typeof v === 'string' && v && !(k === 'period' && v === 'any')) query[k] = v
    void router.replace({ query })
    if (import.meta.client) scrollTo({ top: 0, behavior: 'smooth' })
  }
  const clear = () => void router.replace({ query: {} })
  const filtered = computed(() => !!(category.value || person.value || organizer.value || subject.value || period.value !== 'any' || important.value))

  const toQuery = (): AuditQuery => ({
    category: category.value || undefined,
    actor_id: person.value || undefined,
    organizer_id: organizer.value || undefined,
    severity: important.value ? 'CRITICAL' : undefined,
    since: f.since(period.value),
    subject_type: subject.value ? subjectType.value || undefined : undefined,
    subject_id: subject.value || undefined,
  })

  return { category, person, personName, organizer, organizerName, subjectType, subject, subjectName, period, important, set, clear, filtered, toQuery, key: () => route.query }
}
