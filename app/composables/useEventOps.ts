import { events } from '~/data/events'
import type { EventStatus, LykEvent, Order, TicketTier, TierSaleStatus } from '~/types'

export const isPublic = (e: LykEvent) => e.status !== 'draft' && (!e.moderation || e.moderation.state === 'clear')
/** May appear in lists: public, and not reachable by its link only. An unlisted event opens from its link and nowhere else. */
export const isListed = (e: LykEvent) => isPublic(e) && e.visibility === 'public'
/** Where an event happens, in a line: "Terra Kulture, Lagos", or "Online" for one with no venue. */
export const placeLabel = (e: Pick<LykEvent, 'format' | 'venue' | 'city'>) => [e.venue, e.city].filter(Boolean).join(', ') || (e.format === 'online' ? formatLabel('online') : '')
export const isOver = (e: Pick<LykEvent, 'status' | 'endsAt'>) => ['ended', 'cancelled'].includes(e.status) || new Date(e.endsAt) < new Date()
/** The status to show: an event whose end time has passed reads as ended, even before its stored status catches up. Replays and cancellations keep theirs. */
export const shownStatus = (e: Pick<LykEvent, 'status' | 'endsAt'>): EventStatus => (['scheduled', 'starting-soon', 'live'].includes(e.status) && isOver(e) ? 'ended' : e.status)

/** Where a tier's sales stand, counting tickets taken on this device since the API was read. */
export const tierState = (t: Pick<TicketTier, 'saleStatus' | 'remaining' | 'minPerOrder'>): TierSaleStatus => (t.saleStatus !== 'ended' && t.remaining < Math.max(1, t.minPerOrder) ? 'sold-out' : t.saleStatus)

export type OfferState = 'cancelled' | 'ended' | 'paused' | 'on-sale' | 'scheduled' | 'sold-out' | 'sales-ended'
/**
 * What a card or a page says about buying: the state, and the lowest price still to be had (null when
 * nothing is, 0 when a free ticket is). Tiers not yet on sale count towards the price: "From ₦5,000".
 */
export function eventOffer(e: Pick<LykEvent, 'status' | 'endsAt' | 'salesPaused' | 'tiers'>): { state: OfferState; from: number | null } {
  const tiers = e.tiers.filter((t) => !t.hidden).map((t) => ({ price: t.price + (t.fee ?? 0), state: tierState(t) }))
  const open = tiers.filter((t) => t.state === 'on-sale' || t.state === 'scheduled')
  const from = open.length ? Math.min(...open.map((t) => t.price)) : null
  const state: OfferState = e.status === 'cancelled' ? 'cancelled' : isOver(e) ? 'ended' : e.salesPaused ? 'paused'
    : open.some((t) => t.state === 'on-sale') ? 'on-sale' : open.length ? 'scheduled' : tiers.some((t) => t.state === 'sold-out') ? 'sold-out' : 'sales-ended'
  return { state, from }
}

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

/** After an event is cancelled: every paid order on this device moves to a refund request for an admin to decide. Answers how many. */
export function requestRefundsFor(slug: string, orders: Order[]) {
  let n = 0
  for (const o of orders) if (o.eventSlug === slug && o.status === 'paid') { o.status = 'refund-requested'; o.refundReason = 'Event cancelled by the organizer'; n++ }
  return n
}

/** Replay the stored orders onto ticket inventory once when the app loads. */
export function applyInventory(orders: Order[]) {
  for (const o of orders) {
    if (o.status === 'refunded') continue
    const t = events.find((e) => e.slug === o.eventSlug)?.tiers.find((x) => x.id === o.tierId)
    if (t) t.remaining = Math.max(0, t.remaining - o.qty)
  }
}

export interface AiFlags { search: boolean; support: boolean; organizer: boolean; personalization: boolean }
export const useAiFlags = () => useState<AiFlags>('ai-flags', () => ({ search: true, support: true, organizer: true, personalization: true }))
