export type EventFormat = 'in-person' | 'online' | 'hybrid'
/** `draft`: only its organizer sees it (it never appears in the public catalogue). */
export type EventStatus = 'draft' | 'scheduled' | 'starting-soon' | 'live' | 'ended' | 'replay' | 'cancelled'
export type Category =
  | 'Music' | 'Nightlife' | 'Food & Drink' | 'Arts & Culture' | 'Business' | 'Tech' | 'Wellness' | 'Comedy' | 'Sports' | 'Film'
  | 'Fashion' | 'Education' | 'Family' | 'Community' | 'Charity' | 'Faith' | 'Gaming' | 'Travel' | 'Other'
/** `unlisted`: reachable by its link, never listed in the catalogue. */
export type EventVisibility = 'public' | 'unlisted'
/** Where a tier's sales stand right now, as the API works it out. */
export type TierSaleStatus = 'on-sale' | 'scheduled' | 'ended' | 'sold-out'
/** What stops a draft from being published: the API's `publish_blockers`. */
export type PublishBlocker = 'starts_at' | 'tiers' | 'venue' | 'city'
export interface EventFaq { question: string; answer: string }
/** One line of the programme. `time` is the clock time at the venue, "HH:MM". */
export interface EventAgendaItem { time: string; title: string; description: string }
/** `photoKey` is what the API keeps (send it back as it was given); `photoUrl` is where the picture is shown from. */
export interface EventLineupItem { name: string; role: string; photoKey?: string | null; photoUrl?: string | null }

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
  price: number // major units of the event's currency, 0 = free
  /** LykPass's service fee per ticket in major units, VAT included (0 when free). The buyer pays price + fee. */
  fee?: number
  remaining: number
  maxPerOrder: number
  minPerOrder: number
  /** ISO instants; null: on sale once published / until the event ends. */
  salesStartsAt: string | null
  salesEndsAt: string | null
  saleStatus: TierSaleStatus
  /** Kept off the event page. Only the organizer's view contains hidden tiers. */
  hidden: boolean
  /** Tickets sold. Only in the organizer's view. */
  sold?: number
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
  /** IANA name ("Africa/Lagos"): show the event's times in it (fmtDate / fmtTime take it). */
  timezone: string
  visibility: EventVisibility
  publishedAt: string | null
  /** When the organizer called it off; null unless cancelled. */
  cancelledAt?: string | null
  /** The cover to show: the uploaded one, else one of our own pictures, else the default. */
  image: string
  /** True when `image` is a file the organizer uploaded. */
  hasUploadedCover: boolean
  faqs: EventFaq[]
  agenda: EventAgendaItem[]
  lineup: EventLineupItem[]
  /** ISO 3166-1 alpha-2: where the event is held and sold. Its currency is the event's. */
  country: string
  /** Where the venue is on the map (picked from Google's suggestions), with Google's id for it. */
  latitude?: number | null
  longitude?: number | null
  placeId?: string | null
  /** ISO 4217. Tier prices are in its major units (8000 = ₦8,000). */
  currency: string
  /** The language the organizer wrote in ("en" | "fr" | "es" | "de"), when the API knows it. */
  language?: string | null
  /** True when the texts are a machine translation into the page's language; never in the organizer's own view. */
  translated?: boolean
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
  /* Only in the organizer's own view (useMyEvents); absent in the public catalogue. */
  /** Where it is watched, when not on Lykluk. */
  onlineUrl?: string | null
  ticketsSold?: number
  ticketsTotal?: number
  /** Anyone ever booked it, refunded since or not: it can't be deleted, even with `ticketsSold` back at 0. */
  hasBookings?: boolean
  /** Empty when a draft is ready to publish. */
  publishBlockers?: PublishBlocker[]
  createdAt?: string
  updatedAt?: string
  /** Moderation triage: AI flags, a human decides. Absent means clear. */
  moderation?: Moderation
}

export interface Moderation { state: 'clear' | 'in-review' | 'rejected'; reasons: string[]; priority: 'low' | 'medium' | 'high'; submittedAt: string; decidedAt?: string; note?: string }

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
