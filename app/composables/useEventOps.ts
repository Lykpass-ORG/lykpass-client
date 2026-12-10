import { events } from '~/data/events'
import type { EventStatus, LykEvent, Moderation, Order } from '~/types'

export const isPublic = (e: LykEvent) => !e.moderation || e.moderation.state === 'clear'
export const isOver = (e: Pick<LykEvent, 'status' | 'endsAt'>) => ['ended', 'cancelled'].includes(e.status) || new Date(e.endsAt) < new Date()
/** The status to show: an event whose end time has passed reads as ended, even before its stored status catches up. Replays and cancellations keep theirs. */
export const shownStatus = (e: Pick<LykEvent, 'status' | 'endsAt'>): EventStatus => (['scheduled', 'starting-soon', 'live'].includes(e.status) && isOver(e) ? 'ended' : e.status)

export type BlockKind = 'unavailable' | 'cancelled' | 'paused' | 'ended'
/** Which kind of block bookingBlock() reports, for pages that show more than its sentence. Keep the order the same. */
export function bookingBlockKind(e: LykEvent): BlockKind | null {
  if (!isPublic(e)) return 'unavailable'
  if (e.status === 'cancelled') return 'cancelled'
  if (e.salesPaused) return 'paused'
  if (new Date(e.endsAt) < new Date()) return 'ended'
  return null
}

/** Why an event can't take bookings right now, or null when it can. */
export function bookingBlock(e: LykEvent): string | null {
  if (!isPublic(e)) return tr('org.ops.block.unavailable')
  if (e.status === 'cancelled') return tr('org.ops.block.cancelled')
  if (e.salesPaused) return tr('org.ops.block.paused')
  if (new Date(e.endsAt) < new Date()) return tr('org.ops.block.ended')
  return null
}

/*
 * Moderation reasons and notes are stored in English with the event (they're part of the record a reviewer sees).
 * Show them with moderationText(), which translates the known ones and passes anything else through.
 */
const moderationKeys: Record<string, string> = {
  'Possible prohibited content': 'prohibited',
  'Says "free" but has priced tickets (misleading pricing)': 'free',
  'Unusually high ticket price': 'price',
  'Looks like spam': 'spam',
  'Possible duplicate listing': 'duplicate',
  'Cleared automatically after edits': 'cleared',
}
export const moderationText = (s: string) => (moderationKeys[s] ? tr(`org.ops.moderation.${moderationKeys[s]}`) : s)

const banned = /\b(guaranteed returns|get rich|crypto giveaway|weapons?|firearms?|escort|adult services|counterfeit|fake id)\b/i
/** Moderation triage (AI-05): rules flag, a human decides. Nothing here ever blocks an event on its own. */
export function moderationCheck(e: Pick<LykEvent, 'title' | 'summary' | 'description' | 'tiers' | 'slug'>): Moderation {
  const reasons: string[] = []
  let priority: Moderation['priority'] = 'low'
  const text = `${e.title} ${e.summary} ${e.description}`
  if (banned.test(text)) { reasons.push('Possible prohibited content'); priority = 'high' }
  if (/\bfree\b/i.test(`${e.title} ${e.summary}`) && e.tiers.some((t) => t.price > 0) && !e.tiers.every((t) => t.price > 0 && /free (entry|drink|first)/i.test(text))) { reasons.push('Says "free" but has priced tickets (misleading pricing)'); priority = priority === 'high' ? 'high' : 'medium' }
  if (e.tiers.some((t) => t.price > 500000)) { reasons.push('Unusually high ticket price'); priority = priority === 'high' ? 'high' : 'medium' }
  if ((text.match(/https?:\/\//g) ?? []).length > 2 || /(.)\1{7,}/.test(text) || (text.length > 40 && text.replace(/[^A-Z]/g, '').length / text.replace(/[^A-Za-z]/g, '').length > 0.7)) { reasons.push('Looks like spam'); priority = priority === 'high' ? 'high' : 'medium' }
  if (events.some((x) => x.slug !== e.slug && x.title.trim().toLowerCase() === e.title.trim().toLowerCase())) { reasons.push('Possible duplicate listing'); priority = priority === 'high' ? 'high' : 'low' }
  return { state: reasons.length ? 'in-review' : 'clear', reasons, priority, submittedAt: new Date().toISOString() }
}

/**
 * Change an event. Events the organizer published are saved whole; the sample catalogue is saved as a small patch.
 * Tier edits are limited on purpose: price can change (it only affects new sales) and capacity can only grow.
 */
export function patchEvent(slug: string, patch: Partial<LykEvent> = {}, tierEdits: Record<string, { price?: number; capacityAdd?: number }> = {}) {
  const org = useOrganizer()
  const e = events.find((x) => x.slug === slug)
  if (!e) return
  Object.assign(e, patch)
  for (const [id, ed] of Object.entries(tierEdits)) {
    const t = e.tiers.find((x) => x.id === id)
    if (!t) continue
    if (ed.price !== undefined) t.price = Math.max(0, Math.round(ed.price))
    if (ed.capacityAdd) { t.capacity += ed.capacityAdd; t.remaining += ed.capacityAdd }
  }
  if (org.value.published.some((x) => x.slug === slug)) return // saved whole with the published list
  org.value.patches[slug] = { ...(org.value.patches[slug] ?? {}), ...patch }
  for (const [id, ed] of Object.entries(tierEdits)) {
    const cur = (org.value.tierEdits[slug] ??= {})
    cur[id] = { price: ed.price ?? cur[id]?.price, capacityAdd: (cur[id]?.capacityAdd ?? 0) + (ed.capacityAdd ?? 0) }
  }
}

/** Cancel an event: it stops selling, and every paid order moves to a refund request for an admin to decide. */
export function cancelEvent(slug: string, orders: Order[]) {
  patchEvent(slug, { status: 'cancelled' })
  let n = 0
  for (const o of orders) if (o.eventSlug === slug && o.status === 'paid') { o.status = 'refund-requested'; o.refundReason = 'Event cancelled by the organizer'; n++ }
  return n
}

/** Replay the stored orders onto ticket inventory once when the app loads. */
export function applyInventory(orders: Order[]) {
  const org = useOrganizer()
  for (const p of org.value.published) for (const t of p.tiers) t.remaining = t.capacity
  for (const o of orders) {
    if (o.status === 'refunded') continue
    const t = events.find((e) => e.slug === o.eventSlug)?.tiers.find((x) => x.id === o.tierId)
    if (t) t.remaining = Math.max(0, t.remaining - o.qty)
  }
}

export interface AiFlags { search: boolean; support: boolean; organizer: boolean; personalization: boolean }
export const useAiFlags = () => useState<AiFlags>('ai-flags', () => ({ search: true, support: true, organizer: true, personalization: true }))
