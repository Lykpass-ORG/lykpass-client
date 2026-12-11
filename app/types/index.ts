export type EventFormat = 'in-person' | 'online' | 'hybrid'
export type EventStatus = 'scheduled' | 'starting-soon' | 'live' | 'ended' | 'replay' | 'cancelled'
export type Category = 'Music' | 'Nightlife' | 'Food & Drink' | 'Arts & Culture' | 'Business' | 'Tech' | 'Wellness' | 'Comedy'

export type TierPreset = 'individual' | 'duo' | 'trio' | 'group-5' | 'table' | 'vip' | 'custom'

export interface TicketTier {
  id: string
  name: string
  preset: TierPreset
  /** People admitted by one ticket of this tier (1 = individual, 2 = duo, 8 = a table of 8 ...). */
  groupSize: number
  /** Total tickets of this tier the organizer is selling. */
  capacity: number
  description: string
  price: number // naira, 0 = free
  remaining: number
  maxPerOrder: number
  perks: string[]
}

export interface LykEvent {
  id: string
  slug: string
  title: string
  summary: string
  description: string
  category: Category
  tags: string[]
  format: EventFormat
  status: EventStatus
  city: string
  venue: string
  address: string
  startsAt: string // ISO
  endsAt: string
  image: string
  /** ISO 3166-1 alpha-2: where it is sold, the organizer's country. */
  country: string
  /** ISO 4217. Tier prices are in its major units (8000 = ₦8,000). */
  currency: string
  /** `logo` is the organizer's logo URL (the API's `logo_url`); without one their initial is shown. */
  organizer: { id: string; name: string; verified: boolean; events: number; logo?: string | null }
  tiers: TicketTier[]
  ageGuidance: string
  refundPolicy: string
  parking: boolean
  popularity: number // 0-100
  stream?: { source: 'lykluk' | 'external'; joinOpensMinutesBefore: number; replayDays?: number }
  /** Set when sales are paused by the organizer. Existing tickets stay valid. */
  salesPaused?: boolean
  /** Moderation triage: AI flags, a human decides. Absent means clear. */
  moderation?: Moderation
}

export interface Moderation { state: 'clear' | 'in-review' | 'rejected'; reasons: string[]; priority: 'low' | 'medium' | 'high'; submittedAt: string; decidedAt?: string; note?: string }

export interface SearchSignal { label: string; kind: 'city' | 'price' | 'date' | 'category' | 'format' | 'vibe' | 'feature' }

export interface ParsedQuery {
  raw: string
  city?: string
  maxPrice?: number
  dateRange?: { from: Date; to: Date; label: string }
  category?: Category
  format?: EventFormat
  parking?: boolean
  free?: boolean
  keywords: string[]
  signals: SearchSignal[]
  /** Standard keyword search: events must contain at least one of the words. */
  strict?: boolean
}

export interface SearchHit { event: LykEvent; reasons: string[]; score: number }

export interface Attendee { id: string; name: string; email: string; group: number; code: string }

export interface Order {
  id: string
  eventSlug: string
  tierId: string
  tierName: string
  qty: number
  groupSize: number
  total: number
  buyer: { name: string; email: string }
  attendees: Attendee[]
  status: 'paid' | 'refund-requested' | 'refunded'
  placedAt: string
  refundReason?: string
}
