import type {
  ApiAttendee, ApiCheckIn, ApiEventSales, ApiOrder, ApiOrderInput, ApiOrderItemInput, ApiOrderStatus, ApiOrganizerOrder, ApiPagination, ApiQuote, ApiDocumentLink, ApiTicket,
} from '~/utils/api'

/**
 * Buying tickets and the door, against the API (lykpass-api `app/modules/orders`). The API decides prices,
 * stock and every status: the client only shows what it answers. Its messages arrive translated, so an
 * error's `message` can be shown as it is.
 *
 * Buying needs no account: the buyer's own calls send the session when there is one ('optional') and the
 * order's key when this device has it (useOrderKeys), so the owner and a guest use the same calls.
 */
export function useTicketsApi() {
  const api = useApi()
  const qs = (o: Record<string, string | number | boolean | null | undefined>) => {
    const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    return p.length ? `?${p.join('&')}` : ''
  }
  type Paged<T> = { items: T[]; pagination: ApiPagination | null }
  const paged = async <T>(path: string): Promise<Paged<T>> => {
    const r = await api.get<T[]>(path, true)
    return { items: r.data, pagination: r.meta.pagination ?? null }
  }
  return {
    /* The buyer */
    /** With `coupon`, the answer's `coupon` says whether it applies; when it doesn't, the prices are the full ones. */
    quote: async (eventId: string, items: ApiOrderItemInput[], coupon = '') =>
      (await api.post<ApiQuote>('/orders/quote', { event_id: eventId, items, ...(coupon ? { coupon } : {}) }, 'optional')).data,
    /** Signed out, `buyer_name` and `buyer_email` are required; the answer's `access_key` is kept on this device. */
    place: async (body: ApiOrderInput) => {
      const order = (await api.post<ApiOrder>('/orders', body, 'optional')).data
      if (order.access_key) rememberOrderKey(order.id, order.access_key, body.event_id)
      return order
    },
    order: async (id: string) => (await api.get<ApiOrder>(`/orders/${id}`, 'optional', orderKeyHeaders(id))).data,
    /** Asks the payment company where the payment stands; the order comes back settled when it has been paid. */
    refresh: async (id: string) => (await api.post<ApiOrder>(`/orders/${id}/refresh`, undefined, 'optional', orderKeyHeaders(id))).data,
    cancel: async (id: string) => (await api.post<ApiOrder>(`/orders/${id}/cancel`, undefined, 'optional', orderKeyHeaders(id))).data,
    /** A short-lived link to the order's PDF receipt, in the language it was bought in. Fetch one per download. */
    receipt: async (id: string) => (await api.get<ApiDocumentLink>(`/orders/${id}/receipt`, 'optional', orderKeyHeaders(id))).data,
    /** The same for a PDF of its tickets, with the names on them now: only while they let people in (`TICKETS_NOT_VALID`). */
    ticketsPdf: async (id: string) => (await api.get<ApiDocumentLink>(`/orders/${id}/tickets`, 'optional', orderKeyHeaders(id))).data,
    /**
     * One booking by its ID (the six characters on the receipt and the ticket). Your own opens at once; any other
     * needs the email it was made with (`BOOKING_EMAIL_REQUIRED`), and its key is then kept on this device.
     */
    find: async (reference: string, email = '') => {
      const order = (await api.post<ApiOrder>('/orders/find', { reference, ...(email ? { email } : {}) }, 'optional')).data
      if (order.access_key) rememberOrderKey(order.id, order.access_key, order.event.id)
      return order
    },
    /** "Find my tickets": the API emails the links to the orders bought with this email, to that email only. */
    lookup: async (email: string) => { await api.post<null>('/orders/lookup', { email }) },
    /** The buyer's orders. `when`: `UPCOMING` (the event has not ended, soonest first) or `PAST` (latest first). */
    mine: (opts: { status?: ApiOrderStatus; when?: 'UPCOMING' | 'PAST'; cursor?: string | null; limit?: number } = {}) => paged<ApiOrder>(`/orders${qs({ status: opts.status, when: opts.when, cursor: opts.cursor, limit: opts.limit ?? 20 })}`),
    renameTicket: async (ticketId: string, holderName: string, orderId?: string) =>
      (await api.patch<ApiTicket>(`/tickets/${ticketId}`, { holder_name: holderName }, 'optional', orderId ? orderKeyHeaders(orderId) : undefined)).data,

    /* The organizer and the door */
    attendees: (eventId: string, opts: { q?: string; checkedIn?: boolean | null; cursor?: string | null; limit?: number } = {}) =>
      paged<ApiAttendee>(`/organizers/me/events/${eventId}/attendees${qs({ q: opts.q, checked_in: opts.checkedIn, cursor: opts.cursor, limit: opts.limit ?? 50 })}`),
    sales: async (eventId: string) => (await api.get<ApiEventSales>(`/organizers/me/events/${eventId}/sales`, true)).data,
    checkIn: async (eventId: string, code: string) => (await api.post<ApiCheckIn>(`/organizers/me/events/${eventId}/check-in`, { code }, true)).data,
    checkInTicket: async (eventId: string, ticketId: string) => (await api.post<ApiCheckIn>(`/organizers/me/events/${eventId}/tickets/${ticketId}/check-in`, undefined, true)).data,
    undoCheckIn: async (eventId: string, ticketId: string) => (await api.del<ApiCheckIn>(`/organizers/me/events/${eventId}/tickets/${ticketId}/check-in`)).data,
    eventOrders: (eventId: string, opts: { q?: string; cursor?: string | null; limit?: number } = {}) =>
      paged<ApiOrganizerOrder>(`/organizers/me/events/${eventId}/orders${qs({ q: opts.q, cursor: opts.cursor, limit: opts.limit ?? 30 })}`),
    refund: async (eventId: string, orderId: string) => (await api.post<ApiOrganizerOrder>(`/organizers/me/events/${eventId}/orders/${orderId}/refund`, undefined, true)).data,
  }
}

/** An amount in minor units of `currency`, in the reader's language: "₦12,500", "12,50 €". 0 stays "0", not "Free". */
export const money = (minor: number, currency: string) => fmtNaira(fromMinor(minor, currency), currency)
/** The event was called off and this order hangs on it. An order the organizer refunded before that keeps its own reason. */
export const eventOff = (o: ApiOrder) => (o.refund_reason ? o.refund_reason === 'EVENT_CANCELLED' : o.event.status === 'CANCELLED')
/** The event is over: its tickets can't be used any more. */
export const eventOver = (o: ApiOrder) => new Date(o.event.ends_at).getTime() <= Date.now()
/**
 * What a buyer reads about money on an order that is refunded or whose event was called off, the same on
 * My tickets and on the order's own page: how much comes back, how, and when. Null when there is nothing
 * to say. A PAID order of a cancelled event is one whose refund is about to start.
 */
export function useRefundNote() {
  const { t } = useI18n()
  return (o: ApiOrder): { body: string; sent: string } | null => {
    const off = eventOff(o)
    const note = (body: string, sent = '') => ({ body, sent })
    if (o.status === 'PENDING') return off ? note(t('order.off.pending')) : null
    if (o.status === 'EXPIRED' || o.status === 'CANCELLED') return off ? note(t('order.cancelled.body')) : null
    if (o.status === 'PAID' && !off) return null
    if (!o.total) return note(t(off ? 'order.off.free' : 'order.off.freeRefund'))
    const sent = o.status === 'REFUNDED' && o.refunded_at ? t('order.off.sent', { date: fmtDate(o.refunded_at, { day: 'numeric', month: 'long', year: 'numeric' }) }) : ''
    if (o.refund_reason === 'DISPUTE_LOST') return note(t('order.reason.DISPUTE_LOST')) // sent by their bank, not by us
    if (!off) return note(t(`order.reason.${o.refund_reason ?? 'ORGANIZER'}`), sent)
    const amount = money(o.total, o.currency)
    return o.status === 'REFUNDED' ? note(t('order.off.refunded', { amount }), sent) : note(t('order.off.refunding', { amount, email: o.buyer_email }))
  }
}
/** What a ticket's QR code holds. The door scanner reads the code back out of it. */
export const ticketQrText = (code: string) => `LYK1:${code}`
/** A code as people read it out: four groups of five. */
export const groupCode = (code: string) => code.match(/.{1,5}/g)?.join(' ') ?? code

/** How each order status looks: a label key and colours that pass contrast on both themes. */
export const ORDER_TONE: Record<ApiOrderStatus, string> = {
  PENDING: 'bg-warn-tint text-warn',
  PAID: 'bg-ok-tint text-ok',
  EXPIRED: 'bg-line text-mute',
  CANCELLED: 'bg-line text-mute',
  REFUNDING: 'bg-warn-tint text-warn',
  REFUNDED: 'bg-line text-mute',
}
/** The label a buyer sees on an order in a list: its status, but a ticket for an event that is over is never "Valid". */
export const orderBadge = (o: ApiOrder): { label: string; tone: string } =>
  o.status === 'PAID' && !eventOff(o) && eventOver(o)
    ? { label: 'tickets.eventEnded', tone: 'bg-line text-mute' }
    : { label: `tickets.status.${o.status}`, tone: ORDER_TONE[o.status] }
