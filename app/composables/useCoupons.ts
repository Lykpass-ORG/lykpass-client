import type { ApiCoupon, ApiCouponInput, ApiCouponState, ApiCouponUse } from '~/utils/api'

/** Where each state of a coupon sits: its colours pass contrast on both themes. */
export const COUPON_TONE: Record<ApiCouponState, string> = {
  LIVE: 'bg-ok-tint text-ok',
  SCHEDULED: 'bg-tint text-ink-2',
  PAUSED: 'bg-warn-tint text-warn',
  USED_UP: 'bg-line text-mute',
  ENDED: 'bg-line text-mute',
}
export const COUPON_STATES: ApiCouponState[] = ['LIVE', 'SCHEDULED', 'PAUSED', 'USED_UP', 'ENDED']

/** The coupons of the organizer being worked in (lykpass-api `app/modules/coupons`; owners and managers). */
export function useCoupons() {
  const api = useApi()
  const BASE = '/organizers/me/coupons'
  const page = async <T>(path: string, query: Record<string, string | null | undefined>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) if (v) p.set(k, v)
    const res = await api.get<T[]>(`${path}?${p}`, true)
    return { items: res.data, next: res.meta.pagination?.has_more ? res.meta.pagination.next_cursor ?? null : null }
  }
  return {
    list: (opts: { state?: ApiCouponState | ''; q?: string; limit?: number } = {}, cursor: string | null = null) =>
      page<ApiCoupon>(BASE, { state: opts.state, q: opts.q?.trim().slice(0, 80), limit: String(opts.limit ?? 10), cursor }),
    create: (body: ApiCouponInput) => api.post<ApiCoupon>(BASE, body, true),
    update: (id: string, body: Partial<ApiCouponInput> & { active?: boolean }) => api.patch<ApiCoupon>(`${BASE}/${id}`, body),
    remove: (id: string) => api.del<null>(`${BASE}/${id}`),
    uses: (id: string, cursor: string | null = null) => page<ApiCouponUse>(`${BASE}/${id}/uses`, { limit: '20', cursor }),
  }
}

/** What a coupon asks for, as short lines: which event and tickets, from how many or how much, until when, how often. */
export function useCouponTerms() {
  const { t } = useI18n()
  return (c: Pick<ApiCoupon, 'event' | 'tiers' | 'min_tickets' | 'min_amount' | 'currency' | 'starts_at' | 'ends_at' | 'max_per_buyer'>): string[] => {
    const zone = c.event?.timezone ?? browserTimeZone()
    const day = (iso: string) => fmtDate(iso, { day: 'numeric', month: 'short', year: 'numeric' }, zone)
    const out = [c.event?.title || t('coupons.terms.allEvents')]
    if (c.tiers.length) out.push(c.tiers.map((x) => x.name).join(', '))
    if (c.min_tickets > 1) out.push(t('coupons.terms.minTickets', { n: c.min_tickets }))
    if (c.min_amount && c.currency) out.push(t('coupons.terms.minAmount', { amount: money(c.min_amount, c.currency) }))
    if (c.starts_at && new Date(c.starts_at).getTime() > Date.now()) out.push(t('coupons.terms.from', { date: day(c.starts_at) }))
    if (c.ends_at) out.push(t('coupons.terms.until', { date: day(c.ends_at) }))
    if (c.max_per_buyer) out.push(t('coupons.terms.perBuyer', c.max_per_buyer))
    return out
  }
}
