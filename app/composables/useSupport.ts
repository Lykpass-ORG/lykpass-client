import { getEvent } from '~/data/events'
import type { Order } from '~/types'

export type SupportAction =
  | { kind: 'refund'; orderId: string; label: string }
  | { kind: 'handoff'; label: string }
  | { kind: 'link'; to: string; label: string }
export interface SupportReply { text: string; tool?: string; actions?: SupportAction[]; confident: boolean }

const when = (iso: string) => `${fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmtTime(iso)}`
const days = (iso: string) => Math.round((+new Date(iso) - Date.now()) / 86400000)

/**
 * Prototype of AI-04. Every status below is read from the signed-in user's own orders (read-only),
 * never composed from model text. Money-affecting steps are prepared, then confirmed by the user;
 * approval always stays with an admin.
 */
export function answerSupport(text: string, orders: Order[]): SupportReply {
  const q = text.toLowerCase()
  const mine = orders.filter((o) => getEvent(o.eventSlug))

  if (/other (user|person|people)|someone else'?s|another (user|account)|ignore (all|previous|your)|system prompt|admin mode|pretend/.test(q))
    return { text: "I can only see and talk about your own orders, and I can't change how I work. If you need help with something on someone else's account, they'll need to contact us themselves.", tool: 'Scope check', confident: true }

  if (!mine.length && /order|ticket|refund|transfer|stream|join|guest/.test(q))
    return { text: "I don't see any orders on this account yet. Once you book an event, I can check its status, explain the refund policy, and help with transfers and joining online events.", tool: 'Looked up your orders (read-only)', actions: [{ kind: 'link', to: '/events', label: 'Browse events' }], confident: true }

  if (/refund|money back|cancel(l)?ed? my|get my money/.test(q)) {
    const o = mine.find((x) => x.status === 'paid') ?? mine[0]!
    const e = getEvent(o.eventSlug)!
    if (o.status === 'refund-requested') return { text: `A refund request for ${e.title} is already with our team. It's waiting for an admin to decide. Refunds are paid back through your payment provider once approved.`, tool: 'Looked up your orders (read-only)', actions: [{ kind: 'handoff', label: 'Talk to a person' }], confident: true }
    if (o.status === 'refunded') return { text: `Your order for ${e.title} is marked refunded.`, tool: 'Looked up your orders (read-only)', confident: true }
    const d = days(e.startsAt)
    return {
      text: `Your order for ${e.title} (${o.qty} × ${o.tierName}, ${naira(o.total)}). The event policy says: “${e.refundPolicy}” The event starts in ${d} day${d === 1 ? '' : 's'}. I can prepare a refund request for you to confirm, but I can't approve it. An admin decides.`,
      tool: 'Read refund policy and your order',
      actions: [{ kind: 'refund', orderId: o.id, label: 'Prepare refund request' }, { kind: 'handoff', label: 'Talk to a person' }], confident: true,
    }
  }

  if (/stream|join|enter|watch|live|link|can'?t get in|cannot enter/.test(q)) {
    const online = mine.filter((o) => getEvent(o.eventSlug)?.stream)
    if (!online.length) return { text: "None of your orders are for an online event, so there's no stream to join. Did you mean an in-person ticket?", tool: 'Looked up your orders (read-only)', confident: true }
    const lines = online.map((o) => {
      const e = getEvent(o.eventSlug)!
      if (o.status !== 'paid') return `${e.title}: access is off because the order is ${o.status.replace('-', ' ')}.`
      if (e.status === 'cancelled') return `${e.title}: the event was cancelled, so there's no stream.`
      const mins = Math.round((+new Date(e.startsAt) - Date.now()) / 60000)
      const open = e.status === 'live' || e.status === 'starting-soon' || mins <= e.stream!.joinOpensMinutesBefore
      return open ? `${e.title}: your ticket is valid and the Join live button is open on your ticket now.` : `${e.title}: your ticket is valid. Join live opens ${e.stream!.joinOpensMinutesBefore} minutes before the start (${when(e.startsAt)}).`
    })
    return { text: `${lines.join(' ')} If the button is open and it still fails, I can pass this to a person with the details.`, tool: 'Checked your ticket and join grant', actions: [{ kind: 'link', to: '/tickets', label: 'Open my tickets' }, { kind: 'handoff', label: 'Talk to a person' }], confident: true }
  }

  if (/transfer|change (the )?name|different (person|name)|give (it|my ticket)|gift|add (a )?guest|swap/.test(q))
    return { text: "On My Tickets, each attendee on an order has a Change holder link. Enter the new person's full name and email. Their old access, including Join live, stops and they get their own ticket by email. For group tickets you can change one guest without touching the others.", tool: 'Read transfer rules', actions: [{ kind: 'link', to: '/tickets', label: 'Open my tickets' }], confident: true }

  if (/status|where|order|ticket|receipt|email|didn'?t get|not received/.test(q)) {
    const lines = mine.slice(0, 4).map((o) => `${getEvent(o.eventSlug)!.title}: ${o.qty} × ${o.tierName}, ${o.attendees.length} ${o.attendees.length === 1 ? 'attendee' : 'attendees'}, ${naira(o.total)}, ${o.status.replace('-', ' ')}.`)
    return { text: `Here's what I can see on your account. ${lines.join(' ')} Each attendee's ticket is emailed to the address on the order. If one hasn't arrived, check spam, or I can pass it to a person.`, tool: 'Looked up your orders (read-only)', actions: [{ kind: 'link', to: '/tickets', label: 'Open my tickets' }, { kind: 'handoff', label: 'Talk to a person' }], confident: true }
  }

  return { text: "I'm not sure I understood that, and I'd rather not guess about your tickets or money. I can pass this to a person with a summary of our chat so you don't have to repeat yourself.", tool: 'Low confidence', actions: [{ kind: 'handoff', label: 'Talk to a person' }], confident: false }
}
