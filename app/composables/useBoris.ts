import { forecastFor, attendanceFor } from '~/composables/useForecast'
import { attendeeRowsFor } from '~/composables/useAttendees'
import type { LykEvent, Order } from '~/types'
import type { GuestEntry } from '~/composables/useOrganizer'

export interface BorisAction { label: string; to: string }
export interface BorisMsg { id: number; role: 'you' | 'boris'; text: string; basis?: string; actions?: BorisAction[] }

let seq = 0
export const borisWelcome = (): BorisMsg => ({ id: ++seq, role: 'boris', text: "Hi, I'm Boris. I read your events, sales and attendees and answer from them. I can also take you to the right place to act. What would you like to know?" })
export const useBorisChat = () => useState<BorisMsg[]>('boris-chat', () => [borisWelcome()])
export const useBorisOpen = () => useState<boolean>('boris-open', () => false)
export const useBorisPending = () => useState<string>('boris-pending', () => '')
export const useBorisFocus = () => useState<number>('boris-focus', () => 0)
export const nextMsgId = () => ++seq

/** Boris for organizers (L0 answers from your own data; anything that changes something is a link to the page where you do it). */
export function answerOrganizer(text: string, events: LykEvent[], orders: Order[], guests: GuestEntry[]): Omit<BorisMsg, 'id' | 'role'> {
  const t = text.toLowerCase()
  const tiers = events.flatMap((e) => e.tiers.map((x) => ({ e, x, sold: x.capacity - x.remaining })))
  const sold = tiers.reduce((s, a) => s + a.sold, 0)
  const gross = tiers.reduce((s, a) => s + a.sold * a.x.price, 0)
  const group = tiers.filter((a) => a.x.groupSize > 1).reduce((s, a) => s + a.sold, 0)
  const named = events.find((e) => t.includes(e.title.toLowerCase()) || e.title.toLowerCase().split(' ').filter((w) => w.length > 4).some((w) => t.includes(w)))
  const ev = named ?? events[0]

  if (/guest ?list|comp|complimentary|vip list|plus.?one/.test(t))
    return { text: `A guest list lets you add people who get in free, each with their own ticket code. ${ev ? `${guests.filter((g) => g.slug === ev.slug).length} people are on the guest list for ${ev.title} so far.` : ''}`, basis: 'guest list entries', actions: [{ label: 'Open guest list', to: '/organizer/attendees?tab=guestlist' }] }
  if (/forecast|sell out|sellout|expect|predict|will .* sell/.test(t) && ev) {
    const f = forecastFor(ev)
    return f.enough
      ? { text: `${ev.title}: ${f.sold} of ${f.capacity} tickets sold. I expect ${f.finalLo} to ${f.finalHi} by the event, around ${f.finalMid} (${f.confidence.toLowerCase()} confidence). It's an estimate.`, basis: `pace-based forecast for ${ev.title}`, actions: [{ label: 'See the forecast', to: '/organizer' }] }
      : { text: `There isn't enough sales history for ${ev.title} yet, so I won't guess. ${f.reason}`, basis: 'insufficient data' }
  }
  if (/show.?up|attendance|scanner|staff|door/.test(t) && ev) {
    const f = forecastFor(ev)
    if (!f.enough) return { text: `Not enough sales yet to predict attendance for ${ev.title}.`, basis: 'insufficient data' }
    const a = attendanceFor(ev, f.finalMid)
    return { text: `Expect about ${a.lo}–${a.hi}% of ticket holders to show up for ${ev.title}, roughly ${a.people} people. Plan around ${a.scanners} scanner${a.scanners === 1 ? '' : 's'}.`, basis: 'attendance estimate from price and format' }
  }
  if (/find|who is|who's|look ?up|search for/.test(t)) {
    const q = t.replace(/.*(find|who is|who's|look ?up|search for)\s+/, '').trim()
    if (q.length > 2) {
      const hits = events.flatMap((e) => attendeeRowsFor(e, orders, guests).map((r) => ({ e, r }))).filter(({ r }) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)).slice(0, 4)
      if (hits.length) return { text: hits.map(({ e, r }) => `${r.name} (${r.tierName}, ${e.title}, ${r.code})`).join('. ') + '.', basis: 'attendees and guest list across your events', actions: [{ label: 'Open attendees', to: '/organizer/attendees' }] }
      return { text: `I couldn't find anyone matching “${q}”.`, basis: 'attendees and guest list across your events' }
    }
  }
  if (/email|campaign|promote|promotion|subject|marketing|newsletter/.test(t))
    return { text: `I can draft subject lines, copy and audiences${ev ? ` for ${ev.title}` : ''}. You edit and approve every send.`, actions: [{ label: 'Draft a campaign', to: '/organizer/marketing' }] }
  if (/stream|lykluk|replay|online/.test(t))
    return { text: 'Link your Lykluk account once, then schedule streams, set the replay window and a fallback link from the Stream hub.', actions: [{ label: 'Open Stream hub', to: '/organizer/stream' }] }
  if (/create|new event|publish|draft an event|start an event/.test(t))
    return { text: 'Describe the event in a sentence and I draft the page. You review it and press publish yourself.', actions: [{ label: 'Create an event', to: '/organizer/new' }] }
  if (/group|duo|trio|table/.test(t))
    return { text: `${group} of ${sold} tickets (${sold ? Math.round((group / sold) * 100) : 0}%) were group tickets: duo, trio, group of 5, table or custom.`, basis: 'tickets sold per tier where people per ticket > 1' }
  if (/best|top|most popular|sells best/.test(t)) {
    const b = [...tiers].sort((a, c) => c.sold - a.sold)[0]
    return b ? { text: `${b.x.name} for ${b.e.title} is your best seller with ${b.sold} tickets.`, basis: 'tickets sold per tier, ranked' } : { text: 'No sales yet.' }
  }
  if (/sold out|left|remaining/.test(t)) {
    const so = tiers.filter((a) => a.x.remaining === 0)
    return { text: so.length ? `Sold out: ${so.map((a) => `${a.x.name} (${a.e.title})`).join(', ')}.` : 'No tier is sold out yet.', basis: 'tiers with zero tickets remaining' }
  }
  if (/revenue|sales|gross|made|earn|money/.test(t))
    return { text: `Gross ticket sales are ${naira(gross)} from ${sold} tickets, before payment provider fees. Payouts follow Lykpass payout rules.`, basis: 'price × tickets sold, across your events' }
  if (/ticket|sold|how many|how are/.test(t))
    return { text: `${sold} tickets sold across ${events.length} events, ${naira(gross)} gross.`, basis: 'paid tickets across your events' }
  return { text: "I can answer questions about sales, tiers, forecasts, attendance and your attendee list, and point you to the right page to draft an event, run a campaign, set up a stream or build a guest list.", basis: 'question not recognised' }
}
