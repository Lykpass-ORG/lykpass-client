import type { ApiAdminDispute, ApiAdminHold, ApiAdminOrganizer, ApiAdminOrganizerMoney, PlaceHold } from '~/utils/api'

export const ADMIN_PAYOUTS_PER_PAGE = 20

/**
 * LykPass staff only: holding an organizer's payouts and releasing them, and every disputed payment.
 * The rules are the API's (lykpass-api app/modules/payouts/holds.py and app/modules/orders/disputes.py).
 */
export function useAdminPayouts() {
  const api = useApi()
  const paged = async <T>(path: string, cursor: string | null) => {
    const res = await api.get<T[]>(`${path}&limit=${ADMIN_PAYOUTS_PER_PAGE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, true)
    return { items: res.data, next: res.meta.pagination?.has_more ? res.meta.pagination.next_cursor : null }
  }
  return {
    /** Organizers by name, or by their owner's exact email. */
    find: async (q: string) => (await api.get<ApiAdminOrganizer[]>(`/admin/payouts/organizers?q=${encodeURIComponent(q)}`, true)).data,
    organizer: async (id: string) => (await api.get<ApiAdminOrganizerMoney>(`/admin/payouts/organizers/${id}`, true)).data,
    hold: async (organizerId: string, body: PlaceHold) => (await api.post<ApiAdminHold>(`/admin/payouts/organizers/${organizerId}/holds`, body, true)).data,
    release: async (holdId: string) => (await api.post<ApiAdminHold>(`/admin/payouts/holds/${holdId}/release`, {}, true)).data,
    holds: (released: boolean, cursor: string | null) => paged<ApiAdminHold>(`/admin/payouts/holds?released=${released}`, cursor),
    disputes: (decided: boolean, cursor: string | null) => paged<ApiAdminDispute>(`/admin/disputes?decided=${decided}`, cursor),
    /** Ask the payment company again where a dispute stands. */
    refresh: async (disputeId: string) => (await api.post<ApiAdminDispute>(`/admin/disputes/${disputeId}/refresh`, undefined, true)).data,
  }
}
