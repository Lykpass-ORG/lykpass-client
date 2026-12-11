import type { ApiAuditEntry, ApiPagination, AuditQuery } from '~/utils/api'

/** The organizer's audit trail, a page at a time (newest first). The API keeps it fast at any size. */
export function useAudit() {
  const api = useApi()
  const query = (q: AuditQuery, cursor?: string | null, limit = 30) => {
    const p = new URLSearchParams({ limit: String(limit) })
    for (const [k, v] of Object.entries(q)) if (v) p.set(k, String(v))
    if (cursor) p.set('cursor', cursor)
    return p.toString()
  }
  const page = async (q: AuditQuery, cursor?: string | null, limit?: number): Promise<{ items: ApiAuditEntry[]; next: string | null }> => {
    const res = await api.get<ApiAuditEntry[]>(`/organizers/me/audit-logs?${query(q, cursor, limit)}`, true)
    const meta: ApiPagination | null | undefined = res.meta.pagination
    return { items: res.data, next: meta?.has_more ? meta.next_cursor : null }
  }
  return { page }
}
