import type { ApiAuditEntry, ApiPagination, AuditQuery } from '~/utils/api'

export interface AuditPage { items: ApiAuditEntry[]; next: string | null }

/**
 * Audit trails, a page at a time (newest first); the API keeps them fast at any size.
 * `page` is the organizer's own trail (owners); `platform` is everything on LykPass (admins only);
 * `mine` is the person's own account.
 */
export function useAudit() {
  const api = useApi()
  const query = (q: AuditQuery, cursor?: string | null, limit = 30) => {
    const p = new URLSearchParams({ limit: String(limit) })
    for (const [k, v] of Object.entries(q)) if (v) p.set(k, String(v))
    if (cursor) p.set('cursor', cursor)
    return p.toString()
  }
  const read = async (path: string, q: AuditQuery, cursor?: string | null, limit?: number): Promise<AuditPage> => {
    const res = await api.get<ApiAuditEntry[]>(`${path}?${query(q, cursor, limit)}`, true)
    const meta: ApiPagination | null | undefined = res.meta.pagination
    return { items: res.data, next: meta?.has_more ? meta.next_cursor : null }
  }
  const page = (q: AuditQuery, cursor?: string | null, limit?: number) => read('/organizers/me/audit-logs', { ...q, organizer_id: undefined }, cursor, limit)
  const platform = (q: AuditQuery, cursor?: string | null, limit?: number) => read('/admin/audit-logs', q, cursor, limit)
  /** The signed-in person's own account: sign-ins, devices, password, profile, saved events. */
  const mine = (q: AuditQuery, cursor?: string | null, limit?: number) => read('/users/me/audit-logs', { category: q.category, severity: q.severity, since: q.since }, cursor, limit)
  return { page, platform, mine }
}
