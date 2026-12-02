import type { LykEvent } from '~/types'

/**
 * Prototype of the grounded event Q&A (L0, autonomous). Answers are assembled only from this event's
 * own record, so a price, date or policy is never invented. Unknown questions are handed back honestly.
 */
export function answerEventQuestion(e: LykEvent, question: string): { text: string; source: string; known: boolean } {
  const q = question.toLowerCase()
  const open = e.tiers.filter((t) => t.remaining > 0)
  if (/group|guests?|names?|friends|bring/.test(q)) return { text: 'For duo, trio, group and table tickets the person booking adds the full name and email of everyone attending. Each person receives their own ticket.', source: 'Group ticket rules', known: true }
  if (/refund|cancel|money back/.test(q)) return { text: e.refundPolicy, source: 'Refund policy', known: true }
  if (/price|cost|how much|ticket|tier|cheap|vip|pay/.test(q)) {
    if (!open.length) return { text: 'All ticket types are sold out right now.', source: 'Ticket availability', known: true }
    return { text: open.map((t) => `${t.name}${t.groupSize > 1 ? ` (admits ${t.groupSize})` : ''}: ${naira(t.price)}${t.groupSize > 1 && t.price ? ` (${naira(Math.round(t.price / t.groupSize))} each)` : ''}, ${t.remaining} left`).join('. ') + '.', source: 'Ticket tiers', known: true }
  }
  if (/parking|park|car/.test(q)) return { text: e.parking ? `Yes, parking is available at ${e.venue}.` : `The organizer hasn't listed parking at ${e.venue}. A ride-hailing drop-off is the safer plan.`, source: 'Venue details', known: true }
  if (/age|kid|child|id\b|18|family|minor/.test(q)) return { text: e.ageGuidance, source: 'Age guidance', known: true }
  if (/where|address|location|venue|directions/.test(q)) return { text: `${e.venue}, ${e.address}, ${e.city}.`, source: 'Venue details', known: true }
  if (/when|time|start|date|doors|end|long/.test(q)) return { text: `${fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmtTime(e.startsAt)} to ${fmtTime(e.endsAt)} (Lagos time).`, source: 'Event schedule', known: true }
  if (/stream|online|live|join|watch|replay|virtual/.test(q)) {
    if (!e.stream) return { text: 'This is an in-person event with no livestream.', source: 'Event format', known: true }
    return { text: `Ticket holders get a Join live button on their ticket ${e.stream.joinOpensMinutesBefore} minutes before the start.${e.stream.replayDays ? ` Replay access lasts ${e.stream.replayDays} days for ticket holders.` : ''}`, source: 'Stream settings', known: true }
  }
  return { text: "I don't have that in this event's details. You can message the organizer or contact support, and I'll keep this question for them.", source: 'Not in event details', known: false }
}
