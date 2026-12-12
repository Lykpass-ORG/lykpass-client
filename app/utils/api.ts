/** Types and the error class for the Lykpass API (see lykpass-api: one envelope for every response). */

export interface ApiFieldError { field: string; code: string; message: string }
export interface ApiEnvelope<T> {
  status: 'success' | 'error'
  code: string
  /** Already in the user's language: the API answers in the language sent with the request. */
  message: string
  data: T
  errors: ApiFieldError[] | null
  meta: { request_id: string | null; locale: string; timestamp: string; pagination?: ApiPagination | null }
}
/** Lists are cursor-paginated: pass `next_cursor` back as `cursor` for the next page. */
export interface ApiPagination { limit: number; has_more: boolean; next_cursor: string | null }

export type UserRole = 'CUSTOMER' | 'ORGANIZER' | 'ADMIN'
export interface ApiUser {
  id: string; email: string; full_name: string | null; avatar_url: string | null; /** Key of one of our own avatars, e.g. "f3". */ avatar: string | null
  locale: string; roles: UserRole[]; email_verified: boolean; has_password: boolean; created_at: string
}
export interface TokenPair { access_token: string; access_token_expires_at: string; refresh_token: string; refresh_token_expires_at: string }
export interface AuthResult { user: ApiUser; tokens: TokenPair; is_new_user: boolean }
export interface VerificationPending { email: string; code_expires_in: number | null; resend_available_in: number }

/** A country LykPass is open in (GET /countries). `name` is English; render `code` with Intl for the reader's language. */
export interface ApiCountry { code: string; name: string; continent: string; currency: string; tax_percent: number; platform_fee: { type: 'PERCENT' | 'FLAT'; percent: number | null; flat_amount: number | null }; /** Who pays organizers out here; null: payouts aren't open here yet. */ payout_provider?: PayoutProvider | null; /** IANA names of the times kept there, the usual one first: one for most countries. */ timezones: string[] }
export type OrganizerAccountType = 'INDIVIDUAL' | 'CORPORATE'
export interface OrganizerProfileInput {
  account_type: OrganizerAccountType; display_name: string; country: string
  phone?: string | null; legal_name?: string | null; registration_number?: string | null; website?: string | null
}
export interface OrganizerNotifications { sales: boolean; refunds: boolean; low_stock: boolean; stream: boolean; marketing: boolean }
/** What stands between someone and closing their account. `message` says what to do, in the reader's language. */
export interface ApiClosureBlocker {
  reason: 'ADMIN_ACCOUNT' | 'EVENTS_LIVE' | 'REFUNDS_PENDING' | 'DISPUTES_OPEN' | 'MONEY_OWED' | 'PAYOUT_ON_ITS_WAY' | 'MONEY_OWING'
  message: string; organizer_id: string | null; organizer_name: string | null
}
/** What closing the account means for this person (GET /users/me/closure). */
export interface ApiClosure {
  can_close: boolean; blockers: ApiClosureBlocker[]; has_password: boolean; undo_days: number
  upcoming: { title: string; starts_at: string; timezone: string }[]
  organizers: { id: string; name: string }[]; teams: { id: string; name: string }[]
}
export interface ApiClosedAccount { email: string; erase_after: string }
/** Which emails a person wants about the events they go to (GET/PATCH /users/me/notifications). */
export interface UserNotifications { reminders: boolean; live: boolean; news: boolean }
export interface OrganizerProfile extends Required<OrganizerProfileInput> { id: string; /** True when the identity check proved `phone` with a code (an edit drops it). */ phone_verified?: boolean; /** A square image, or null to show the organizer's initial. */ logo_url?: string | null; notifications: OrganizerNotifications; created_at: string; updated_at: string }
/** Which identity check applies: PERSON (KYC of an individual organizer's owner) or BUSINESS (KYB of a registered business). */
export type VerificationKind = 'PERSON' | 'BUSINESS'
export type VerificationState = 'NOT_STARTED' | 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'DECLINED' | 'EXPIRED'
/**
 * The identity check (Didit) that must pass before payout setup (GET /organizers/me/verification).
 * `waiting_for: ACCOUNT_OWNER`: an individual organizer is paid in its owner's name, so only the owner can verify it.
 */
export interface ApiVerification {
  kind: VerificationKind; status: VerificationState; verified: boolean; available: boolean; can_start: boolean
  waiting_for: 'ACCOUNT_OWNER' | null; account_owner_name: string | null
  /** Why an earlier approval no longer counts: the business's registered details or the account type changed. */
  restart_reason: 'BUSINESS_DETAILS_CHANGED' | 'ACCOUNT_TYPE_CHANGED' | null
  verified_name: string | null; verified_at: string | null; phone: string | null; decline_reason: string | null
  consent: { version: string; provider: string; provider_privacy_url: string; provider_terms_url: string }
}
/** Didit's page: redirect to it at once. `resumed`: the check they had started, picked up where they left it. */
export interface ApiVerificationLink { url: string; resumed: boolean }
/** NOT_STARTED → offer setup; ACTION_REQUIRED → the provider needs details; IN_REVIEW → nothing to do; ACTIVE → can be paid. */
export type PayoutSetupStatus = 'NOT_STARTED' | 'ACTION_REQUIRED' | 'IN_REVIEW' | 'ACTIVE' | 'REJECTED'
/** What the organizer agrees to before a payout account is opened. Send `version` back when they tick the box. */
export interface ApiPayoutTerms { version: string; accepted: boolean; accepted_at: string | null; platform_terms_url: string; provider_agreement_url: string | null; provider_privacy_url: string | null }
export type PayoutProvider = 'STRIPE' | 'XENDIT' | 'PAYSTACK' | 'STARTBUTTON'
/**
 * Where payout setup stands in one country (GET /organizers/me/payouts?country=XX). An organizer has one
 * per country it sells in (GET …/payouts/accounts): revenue from a country is paid out there, in its currency.
 * `available` is false where payouts aren't open yet.
 */
export interface ApiPayoutSetup {
  country: string; /** The organizer's own country. */ home: boolean
  available: boolean; provider: PayoutProvider | null; status: PayoutSetupStatus; can_receive_payouts: boolean
  /** True: no provider pages; the organizer picks a bank and types the account number here (Paystack). */
  collects_bank_details: boolean
  /** How they can be paid here, where `collects_bank_details`: a bank account, and in Ghana mobile money too. */
  payout_methods: PayoutMethod[]
  /** The account being paid, masked. Only where `collects_bank_details`. For mobile money, `bank_name` is the network. */
  bank_account: { method: PayoutMethod; bank_name: string; last4: string } | null
  /** Outside the home country, before an account is opened: ask for the statement that they are established there. */
  establishment_confirmation_required: boolean
  status_reason: string | null; requirements_deadline: string | null; terms: ApiPayoutTerms; synced_at: string | null
}
/*
 * Ticket revenue owed to the organizer and paid out (lykpass-api app/modules/payouts/earnings.py).
 * Money is in minor units of `currency`; each country is paid in its own currency, never mixed.
 */
/** One event's revenue not payable yet. `release_at` is null while the event is cancelled (refunded to buyers). */
export interface ApiUpcomingEarning { event_id: string; title: string; ends_at: string; release_at: string | null; cancelled: boolean; amount: number; orders: number }
export interface ApiPayoutBalance {
  country: string; currency: string
  /** Goes out with the next daily payout once `account_status` is ACTIVE. Negative: refunds after a payout, taken off the next. */
  available: number
  upcoming: number; on_hold: number; in_transit: number; paid_out: number
  next_release_at: string | null; account_status: PayoutSetupStatus; upcoming_events: ApiUpcomingEarning[]
  /** Kept back by Lykpass (`holds` says why), and payments whose buyer's bank is deciding. Both outside `available`. */
  held: number; held_events: { event_id: string; title: string; amount: number; orders: number }[]; disputed: number
}
export interface ApiPayoutsOverview { hold_days: number; /** Per currency, the smallest payout. */ minimum: Record<string, number>; balances: ApiPayoutBalance[]; holds: ApiPayoutHold[] }
/** PENDING: being sent · PROCESSING: the provider is moving it · PAID: arrived · FAILED: back in the balance. */
export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED'
export interface ApiPayout {
  id: string; country: string; currency: string; amount: number; status: PayoutStatus
  destination: { provider: PayoutProvider; bank_name: string | null; bank_account_last4: string | null }
  created_at: string; sent_at: string | null; paid_at: string | null; failed_at: string | null
}
/** Per event: `refunds` (negative) are of orders an earlier payout paid; no event: an earlier failed payout paid again. */
export interface ApiPayoutLine { event_id: string | null; title: string | null; sales: number; refunds: number; returned: number; /** Both negative, or positive when given back after all. */ disputes: number; dispute_fees: number; amount: number }
export interface ApiPayoutDetail extends ApiPayout { lines: ApiPayoutLine[] }
/** A hold on payouts as the organizer sees it. `explanation` is ready to show; `reason` is null when Lykpass can't share it. */
export interface ApiPayoutHold { id: string; event_id: string | null; event_title: string | null; reason: HoldReason | null; explanation: string; held_at: string }
export type HoldReason = 'LISTING_REVIEW' | 'FRAUD_SUSPECTED' | 'RULES_BREACH' | 'PROVIDER_REQUIRED' | 'LEGAL'
/** INQUIRY: the bank only asks (staff see these) · OPEN: being decided · WON: the money stays · LOST: the buyer keeps it. */
export type DisputeStatus = 'INQUIRY' | 'OPEN' | 'WON' | 'LOST'
/** A buyer asked their bank for the money back (GET /organizers/me/payouts/disputes). `taken` came off the balance: the organizer's share and the fee. */
export interface ApiDispute {
  id: string; order_reference: string; event_id: string; event_title: string; status: DisputeStatus
  reason: 'FRAUD' | 'NOT_RECEIVED' | 'NOT_AS_DESCRIBED' | 'DUPLICATE' | 'REFUND_EXPECTED' | 'OTHER'
  country: string; currency: string; amount: number; taken: number; respond_by: string | null; opened_at: string; closed_at: string | null
}
/* For LykPass staff (/admin/payouts, /admin/disputes). */
export interface ApiAdminDispute extends ApiDispute { organizer_id: string; organizer_name: string; provider: PayoutProvider; provider_dispute_id: string; provider_status: string; fee: number; checked_at: string }
export interface ApiAdminHold {
  id: string; organizer_id: string; organizer_name: string; event_id: string | null; event_title: string | null
  reason: HoldReason; share_reason: boolean; note: string | null; held_at: string; held_by: string | null
  released_at: string | null; released_by: string | null; release_note: string | null
}
export interface ApiAdminOrganizer { id: string; name: string; legal_name: string | null; country: string; owner_email: string; closed: boolean; held: boolean }
export interface ApiAdminOrganizerMoney extends ApiAdminOrganizer {
  balances: ApiPayoutBalance[]; holds: ApiAdminHold[]
  events: { event_id: string; title: string; ends_at: string; country: string; currency: string; amount: number; held: boolean }[]
}
export interface PlaceHold { event_id: string | null; reason: HoldReason; share_reason: boolean; note: string | null }
/** Where a Paystack payout goes: a bank account, or a mobile money wallet (Ghana). */
export type PayoutMethod = 'BANK' | 'MOBILE_MONEY'
/** A bank the organizer can be paid into (or, for mobile money, a network). Its logo is Lykpass's own copy: `bankLogo(code, name)`. */
export interface ApiBank { code: string; name: string }
/**
 * A single-use link to the payment provider's own pages: redirect to it straight away.
 * `url` is null for a provider that has no such page (Xendit); `by_email` then says the provider
 * emailed the organizer an invitation to finish on its own site.
 */
export interface ApiPayoutLink { url: string | null; expires_at: string | null; by_email: boolean }
/** A team role, as the API names it. */
export type TeamRole = 'OWNER' | 'MANAGER' | 'DOOR'
/** ACTIVE = joined; INVITED = waiting for them to accept; EXPIRED = the emailed link ran out. */
export type TeamMemberStatus = 'ACTIVE' | 'INVITED' | 'EXPIRED'
export interface ApiTeamMember {
  id: string; name: string; email: string; role: TeamRole; status: TeamMemberStatus
  /** The account behind the organizer profile: always an owner, can't be changed or removed. */
  is_account_owner: boolean
  /** This row is the signed-in person: they leave the team instead of being changed or removed. */
  is_you: boolean
  /** Their avatar key once they have joined; an invitation has none yet. */
  avatar?: string | null
  invited_at: string | null; invite_expires_at: string | null; joined_at: string | null
}
export interface ApiTeam { members: ApiTeamMember[]; max_members: number }
export interface TeamInviteInput { email: string; name: string; role: TeamRole }
/** A team the signed-in person joined by accepting an invitation. */
export interface ApiMembership { organizer_id: string; organizer_name: string; role: TeamRole; joined_at: string | null }
/** An organizer the signed-in person can work in: their own account, or a team they joined. */
/** An organizer this person can work in: one they own (an account may own several), or a team they joined. */
export interface ApiWorkspace { organizer_id: string; organizer_name: string; role: TeamRole; is_account_owner: boolean; permissions: string[]; joined_at: string | null; country?: string | null; logo_url?: string | null; website?: string | null; /** The registered business name; null for an individual organizer. */ legal_name?: string | null }
export interface InvitationPreview { organizer_name: string; role: TeamRole; invited_by: string | null; email_hint: string; expires_at: string }
/**
 * A signed form for sending a file straight to storage (POST /…/uploads). Post every `fields` entry, then the
 * file last as `file`, to `url`; then confirm `upload_id` with the API. Valid until `expires_at`.
 */
export type ApiEventCategory =
  | 'MUSIC' | 'NIGHTLIFE' | 'FOOD_DRINK' | 'ARTS_CULTURE' | 'BUSINESS' | 'TECH' | 'WELLNESS' | 'COMEDY' | 'SPORTS' | 'FILM'
  | 'FASHION' | 'EDUCATION' | 'FAMILY' | 'COMMUNITY' | 'CHARITY' | 'FAITH' | 'GAMING' | 'TRAVEL' | 'OTHER'
export type ApiEventFormat = 'IN_PERSON' | 'ONLINE' | 'HYBRID'
/** DRAFT: only its organizer sees it. Live and ended are worked out from the times. */
export type ApiEventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
/** UNLISTED: public by its link, but never in the catalogue. */
export type ApiEventVisibility = 'PUBLIC' | 'UNLISTED'
export type ApiTierSaleStatus = 'ON_SALE' | 'SCHEDULED' | 'ENDED' | 'SOLD_OUT'
/** What stops a draft from being published (`publish_blockers`, and `data.missing` of EVENT_NOT_READY). */
export type ApiPublishBlocker = 'starts_at' | 'tiers' | 'venue' | 'city'
export interface ApiEventStream { source: 'lykluk' | 'external'; join_opens_minutes_before: number; replay_days: number | null }
export interface ApiEventFaq { question: string; answer: string }
/** `time` is the clock time at the venue, "HH:MM". */
export interface ApiEventAgendaItem { time: string; title: string; description: string }
/** In a request send `photo_key` back as it was given and never `photo_url`. */
export interface ApiEventLineupItem { name: string; role: string; photo_key?: string | null; photo_url?: string | null }
export interface ApiEventLineupInput { name: string; role: string; photo_key?: string | null }
/** A line-up picture once it is published (POST /organizers/me/events/lineup-photos). */
export interface ApiLineupPhoto { key: string; url: string }
/** Prices are integers in minor units of `currency` (800000 = ₦8,000.00). `sold` is only in the organizer's view. */
export interface ApiEventTier {
  id: string; name: string; preset: string; group_size: number; capacity: number; remaining: number; description: string; price: number
  max_per_order: number; min_per_order: number; sales_starts_at: string | null; sales_ends_at: string | null; sale_status: ApiTierSaleStatus
  hidden: boolean; sold?: number | null; perks: string[]
  /** LykPass's service fee per ticket (VAT included); the buyer pays price + fee. 0 for free tickets. */ fee?: number
}
export interface ApiEvent {
  id: string; slug: string; status: ApiEventStatus; visibility: ApiEventVisibility; published_at: string | null; cancelled_at?: string | null
  title: string; summary: string; description: string; category: ApiEventCategory; tags: string[]; format: ApiEventFormat
  country: string; currency: string; city: string; venue: string; address: string; starts_at: string; ends_at: string
  /** Where the venue is on the map: both or neither. `place_id` is Google's. */ latitude?: number | null; longitude?: number | null; place_id?: string | null
  /** IANA name: show the times in it. */ timezone: string
  image_url: string | null; has_uploaded_cover: boolean; age_guidance: string; refund_policy: string
  parking: boolean; stream: ApiEventStream | null; sales_paused: boolean; popularity: number
  faqs: ApiEventFaq[]; agenda: ApiEventAgendaItem[]; lineup: ApiEventLineupItem[]
  organizer: { id: string; name: string; verified: boolean; events: number; logo_url: string | null }
  tiers: ApiEventTier[]
  /**
   * The language the organizer wrote the texts in ("en" | "fr" | "es" | "de"; null when unknown), and whether the
   * texts here are a machine translation of them into the language asked for (`?lang=`). `GET /events/{slug}?original=true`
   * answers the texts as written. The organizer's own view is always the original: `translated` is false there.
   */
  language?: string | null; translated?: boolean
  /** Only in the organizer's own view (/organizers/me/events); null or absent in the public catalogue. */
  online_url?: string | null; tickets_sold?: number | null; tickets_total?: number | null; has_bookings?: boolean | null; publish_blockers?: ApiPublishBlocker[] | null
  created_at: string; updated_at: string
}
/** A city with events coming up (GET /events/cities, busiest first). */
export interface ApiEventCity { city: string; country: string; events: number }
/** An organizer's public page (GET /organizers/{id}/public). `events`: public events, past and coming. */
export interface ApiOrganizerPublic { id: string; name: string; verified: boolean; logo_url: string | null; country: string; website: string | null; events: number; since: string }
export interface ApiEventTierInput {
  name: string; preset: string; group_size: number; capacity: number; description: string; price: number
  max_per_order: number; min_per_order: number; sales_starts_at: string | null; sales_ends_at: string | null; hidden: boolean; perks: string[]
}
/** PATCH …/tiers/{id}: only what is sent changes; the sales window sent as null is cleared. */
export type ApiEventTierUpdate = Partial<ApiEventTierInput>
/** POST /organizers/me/events: saved as a draft unless `publish` is true. */
export interface ApiEventInput {
  /** Where it is held (one of GET /countries). Left out: the organizer's home country. The event's currency follows it. */ country?: string
  latitude: number | null; longitude: number | null; place_id: string | null
  title: string; summary: string; description: string; category: ApiEventCategory; tags: string[]; format: ApiEventFormat; city: string; venue: string; address: string
  starts_at: string; ends_at: string; timezone: string; visibility: ApiEventVisibility; slug?: string | null
  image_url: string | null; online_url: string | null; age_guidance: string; refund_policy: string; parking: boolean; stream: ApiEventStream | null
  faqs: ApiEventFaq[]; agenda: ApiEventAgendaItem[]; lineup: ApiEventLineupInput[]; tiers: ApiEventTierInput[]; publish?: boolean
}
/** PATCH /organizers/me/events/{id}: only what is sent changes. Tiers change through their own endpoints. */
export type ApiEventUpdate = Partial<Omit<ApiEventInput, 'tiers' | 'publish'>> & { sales_paused?: boolean }

export interface ApiUploadTicket { upload_id: string; method: 'POST'; url: string; fields: Record<string, string>; max_bytes: number; expires_at: string }
/** A device signed in to the account. */
export interface ApiSession { id: string; auth_method: string; user_agent: string | null; ip_address: string | null; created_at: string; last_used_at: string; expires_at: string; is_current: boolean; /** In use at this moment, or minutes ago. */ active_now?: boolean }

/** Something that happened on the account. `title` and `body` arrive already in the reader's language. */
export interface ApiNotification {
  id: string
  /** What happened, e.g. "security.new_sign_in". Branch on this, never on the text. */
  type: string
  /** "security" | "account" | "organizer" | "team": picks the icon. */
  category: string
  title: string; body: string; data: Record<string, unknown>; is_read: boolean; read_at: string | null; created_at: string
}
/** Unread notifications, counted up to 99; `capped` means there are more ("99+"). */
export interface UnreadCount { count: number; capped: boolean }

/** A failed API call. Branch on `code`; show `message` (localized by the API) or a field's own message. */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
    public fields: Record<string, string> = {},
    public data: unknown = null,
  ) { super(message) }
}

/** No answer from the API at all (offline, server down, blocked by CORS). */
export const NETWORK_ERROR = 'NETWORK_ERROR'
export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError

/** The help center on /support (GET /help), in the language of the request and in page order. */
export interface ApiHelpTopic { key: string; label: string; blurb: string }
export interface ApiHelpArticle { key: string; /** `key` of its topic. */ topic: string; question: string; answer: string }
/** Why a reader said an article didn't help. */
export type HelpReason = 'CONFUSING' | 'INCORRECT' | 'MISSING_INFO' | 'NOT_RELEVANT' | 'OTHER'
export interface ApiHelpCenter { topics: ApiHelpTopic[]; articles: ApiHelpArticle[]; /** What to offer after "No", in order. */ reasons: HelpReason[] }
/** The reader's own vote (PUT /help/articles/{key}/feedback). Totals are for admins only. */
export interface ApiHelpVote { article: string; helpful: boolean; reason: HelpReason | null; comment: string | null; changed: boolean }
/** Admins: how helpful one article is (GET /admin/help/articles), the ones that most need work first. */
export interface ApiHelpArticleStats {
  key: string; topic: string; question: string; is_active: boolean
  helpful: number; not_helpful: number; votes: number
  /** Share of "Yes", 0–1; null with no votes. */ helpful_rate: number | null
  /** Lower bound of the 95% Wilson interval of the "Yes" share: a fair rank with few votes. */ score: number
  /** At least 5 votes and fewer than 60% said "Yes". */ needs_attention: boolean
  reasons: Record<HelpReason, number>
}
/** Admins: one reader's current vote (GET /admin/help/feedback, latest first). */
export interface ApiHelpFeedback { article: string; question: string | null; helpful: boolean; reason: HelpReason | null; comment: string | null; locale: string; signed_in: boolean; created_at: string; updated_at: string }

/** The audit trail (GET /organizers/me/audit-logs): who changed what in an organizer, and when. Owners only. */
export type AuditCategory = 'events' | 'orders' | 'coupons' | 'team' | 'payouts' | 'verification' | 'profile' | 'account' | 'security' | 'platform' | 'marketing'
/** INFO everyday work; NOTICE worth a look; CRITICAL money, access, and what can't be undone. */
export type AuditSeverity = 'INFO' | 'NOTICE' | 'CRITICAL'
/** How a changed value is shown. `money` is in minor units of `currency`; `long_text` changed, its content not kept. */
export type AuditChangeFormat = 'text' | 'number' | 'money' | 'datetime' | 'boolean' | 'list' | 'long_text'
export interface ApiAuditChange { field: string; /** Already translated. */ label: string; format: AuditChangeFormat; before: unknown; after: unknown; currency: string | null }
export interface ApiAuditEntry {
  id: string; occurred_at: string; action: string; category: AuditCategory; severity: AuditSeverity
  /** What happened, in the reader's language, without who did it: show `actor.name` beside it. */
  summary: string
  /** USER someone on the team; ADMIN the LykPass support team (never named); SYSTEM LykPass itself (e.g. a payment provider's update). */
  actor: { type: 'USER' | 'ADMIN' | 'SYSTEM'; id: string | null; name: string; email: string | null; is_you: boolean }
  subject: { type: string; id: string | null; label: string | null } | null
  changes: ApiAuditChange[]
  /** The organizer it happened in (null: a person's own account, or LykPass itself). The name comes in the admin trail only. */
  organizer_id: string | null; organizer_name?: string | null
  ip_address: string | null; user_agent: string | null; request_id: string | null
}
export interface AuditQuery { organizer_id?: string; category?: AuditCategory; actor_id?: string; subject_type?: string; subject_id?: string; severity?: AuditSeverity; since?: string; until?: string }

/* ── Orders, tickets and the door (lykpass-api app/modules/orders). Money is in minor units of `currency`. ── */
export type ApiOrderStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'REFUNDING' | 'REFUNDED'
export type ApiRefundReason = 'EVENT_CANCELLED' | 'ORGANIZER' | 'LATE_PAYMENT' | 'DISPUTE_LOST'
export interface ApiOrderItemInput { tier_id: string; quantity: number }
/** POST /orders: `accept_terms` must be true; `buyer_name` left out is the account's name. */
/** Signed out (no account), `buyer_name` and `buyer_email` are required; signed in, the account's email is used. */
export interface ApiOrderInput { event_id: string; items: ApiOrderItemInput[]; buyer_name?: string; buyer_email?: string; accept_terms: boolean; /** They ticked the box for the organizer's emails. */ marketing_opt_in?: boolean; /** An organizer's coupon code, as the quote accepted it. */ coupon?: string }
/** GET /orders/{id}/receipt and /orders/{id}/tickets: one PDF each, good until `expires_at` (a few minutes). */
export interface ApiDocumentLink { url: string; filename: string; expires_at: string }
/** One line of an order: `unit_price` is the full price, `discount` what a coupon takes off the line, `fee` the line's service fee. */
export interface ApiOrderLine { tier_id: string | null; name: string; group_size: number; quantity: number; unit_price: number; unit_fee: number; discount: number; fee: number; amount: number }
/** The code sent with a quote. Not `applied`: `message` says why, in the reader's language. */
export interface ApiQuoteCoupon { code: string; applied: boolean; deal: string | null; reason: string | null; message: string | null; ends_at: string | null }
/** POST /orders/quote: what an order would cost now. The fee is LykPass's service fee, VAT (`fee_tax`) included. */
export interface ApiQuote {
  event_id: string; currency: string; lines: ApiOrderLine[]; quantity: number; admits: number
  /** The tickets, after the coupon's `discount`. */ subtotal: number; fee: number; fee_tax: number; tax_percent: number; total: number
  coupon: ApiQuoteCoupon | null; discount: number
  /** False when everything is free: no payment step. */ payment_required: boolean
  /** False where we can't take payments yet: paid tickets can't be bought. */ payments_available: boolean
  hold_minutes: number
}
export interface ApiOrderEvent {
  id: string; slug: string; title: string; status: ApiEventStatus; format: ApiEventFormat; starts_at: string; ends_at: string; timezone: string
  /** When the organizer called it off, if they did. */ cancelled_at?: string | null
  venue: string; city: string; address: string; country: string; image_url: string | null; organizer_id: string; organizer_name: string
  refund_policy: string; age_guidance: string
}
/** `code` (what the QR holds, as `LYK1:<code>`) is only there for a valid ticket of a paid order. */
export interface ApiTicket { id: string; number: number; tier_name: string; admits: number; holder_name: string; status: 'VALID' | 'VOID'; code: string | null; checked_in_at: string | null }
export interface ApiOrder {
  id: string; reference: string; status: ApiOrderStatus; event: ApiOrderEvent; lines: ApiOrderLine[]; currency: string
  quantity: number; admits: number; subtotal: number; fee: number; fee_tax: number; tax_percent: number; total: number
  buyer_name: string; buyer_email: string
  /** The coupon used, and what it took off: the tickets at full price cost `subtotal + discount`. */ coupon_code: string | null; discount: number
  /** Only while PENDING: the provider's page and until when the tickets are held. */
  payment: { provider: string; url: string | null; expires_at: string | null } | null
  /** Once paid: the number printed on the receipt (LP-2026-000123). */ receipt_number: string | null
  /** Only in the answer to placing an order without an account: the key that opens it (kept by useOrderKeys). */ access_key?: string | null
  tickets: ApiTicket[]; refund_reason: ApiRefundReason | null; created_at: string; paid_at: string | null; refunded_at: string | null
  /** When the refund started; `refunded_at` once the money was sent. */ refund_requested_at?: string | null
}
/** GET /orders/overview: where a buyer goes next (the soonest few, with their tickets), and what needs them. */
export interface ApiOrdersOverview {
  upcoming: ApiOrder[]
  /** All of those, counted up to 99. */ upcoming_count: number
  /** A payment still open, a refund on its way, a cancelled event. */ attention: ApiOrder[]
  /** Any order for an event that is over. */ has_past: boolean
}
/** A ticket on an event's guest list (GET /organizers/me/events/{id}/attendees). */
export interface ApiAttendee {
  ticket_id: string; order_id: string; reference: string; number: number; holder_name: string; buyer_name: string; buyer_email: string
  tier_name: string; admits: number; status: 'VALID' | 'VOID'; checked_in_at: string | null; created_at: string
}
/** Money fields are null for door staff. */
export interface ApiEventSales {
  event_id: string; currency: string; tickets: number; admits: number; checked_in: number; checked_in_admits: number
  orders: number | null; revenue: number | null; refunded: number | null
  tiers: { tier_id: string; name: string; capacity: number; sold: number; held: number; checked_in: number }[]
}
export interface ApiCheckIn { attendee: ApiAttendee; sales: ApiEventSales }
export interface ApiOrganizerOrder {
  id: string; reference: string; status: ApiOrderStatus; buyer_name: string; buyer_email: string; currency: string
  quantity: number; admits: number; subtotal: number; fee: number; total: number; lines: ApiOrderLine[]
  coupon_code: string | null; discount: number
  refund_reason: ApiRefundReason | null; created_at: string; paid_at: string | null; refunded_at: string | null
}

/* ── Coupons (lykpass-api app/modules/coupons). Money is in minor units of `currency`. ── */
export type ApiCouponKind = 'PERCENT' | 'AMOUNT' | 'FREE_TICKETS'
export type ApiCouponState = 'LIVE' | 'SCHEDULED' | 'PAUSED' | 'USED_UP' | 'ENDED'
/** POST /organizers/me/coupons. A PATCH takes any of these; only the fields sent change. */
export interface ApiCouponInput {
  code: string; note: string; kind: ApiCouponKind
  percent_off: number | null; max_discount: number | null
  amount_off: number | null; amount_per: 'ORDER' | 'TICKET'
  buy_quantity: number | null; get_quantity: number | null
  /** Needed when an amount is named and the coupon is for every event. */ currency: string | null
  /** Null: every event of the organizer. */ event_id: string | null; /** Empty: every ticket type. */ tier_ids: string[]
  min_tickets: number; min_amount: number | null; starts_at: string | null; ends_at: string | null
  /** Null: no limit. */ max_uses: number | null; max_per_buyer: number | null
}
export interface ApiCoupon extends Omit<ApiCouponInput, 'event_id' | 'tier_ids' | 'amount_per'> {
  id: string; /** What it gives, in the reader's language: "20% off". */ deal: string; state: ApiCouponState
  amount_per: 'ORDER' | 'TICKET' | null
  event: { id: string; slug: string; title: string; currency: string; timezone: string } | null
  tiers: { id: string; name: string }[]
  uses: number; active: boolean; /** Someone has used it: its code and what it gives can't change. */ locked: boolean
  /** Paid orders that used it, per currency: what was given away and what the organizer still made. */
  totals: { currency: string; orders: number; tickets: number; discount: number; sales: number }[]
  created_at: string
}
export interface ApiCouponUse {
  order_id: string; reference: string; status: ApiOrderStatus; event_id: string; event_title: string; buyer_name: string; buyer_email: string
  quantity: number; currency: string; discount: number; subtotal: number; created_at: string
}

/* ── Marketing emails (lykpass-api app/modules/marketing): organizers write to people who asked for it. ── */
export type SubscriberStatus = 'PENDING' | 'SUBSCRIBED' | 'UNSUBSCRIBED'
export type SubscribeSource = 'CHECKOUT' | 'ORGANIZER_PAGE' | 'ACCOUNT'
export type UnsubscribeSource = 'LINK' | 'ONE_CLICK' | 'ACCOUNT' | 'ORGANIZER' | 'BOUNCE' | 'COMPLAINT'
export type UnsubscribeReason = 'TOO_MANY' | 'NOT_RELEVANT' | 'NEVER_ASKED' | 'MOVED_AWAY' | 'OTHER'
export type MarketingAudience = 'ALL' | 'PAST_BUYERS' | 'CATEGORY'
export interface ApiMarketingOrganizer { id: string; name: string; logo_url: string | null }
/** GET /marketing/consent: `text` is shown word for word beside an unticked box (the API keeps it as proof). `subscribed` is null signed out. */
export interface ApiMarketingConsent { organizer: ApiMarketingOrganizer; text: string; subscribed: boolean | null }
/** What the link in a guest's event reminder opens. The address is masked. */
export interface ApiReminderChoice { email: string; reminders: boolean }
/** What an emailed link manages. `email` is masked; `others`: how many other organizers still email this address. */
export interface ApiEmailPreferences { email: string; organizer: ApiMarketingOrganizer; subscribed: boolean; can_undo: boolean; others: number }
export interface ApiEmailSubscription { organizer: ApiMarketingOrganizer; subscribed: boolean; since: string }
export interface ApiMarketingSender { from_name: string; from_email: string; legal_name: string; reply_to: string | null; postal_address: string | null; /** Both set: emails can go out. */ complete: boolean }
/** What LykPass's email plan lets marketing send, shared by every organizer. Null: no daily limit. */
export interface ApiMarketingSending { per_day: number | null; left_today: number | null; waiting: number; resets_at: string }
export interface ApiMarketingOverview {
  subscribers: { subscribed: number; opted_out: number; pending: number; new_30_days: number; opted_out_30_days: number }
  reasons: { reason: UnsubscribeReason; count: number }[]
  sending: ApiMarketingSending; sender: ApiMarketingSender
  campaigns_limit: number; campaigns_left: number; next_campaign_at: string | null
}
export interface ApiSubscriber { id: string; email: string; name: string | null; status: SubscriberStatus; since: string; source: SubscribeSource; unsubscribe_source: UnsubscribeSource | null; unsubscribe_reason: UnsubscribeReason | null }
export interface ApiMarketingAudience { audience: MarketingAudience; total: number; without_ticket_holders: number }
export interface ApiMarketingDraft { key: string; label: string; subject: string; body: string }
export interface MarketingContentInput { event_id: string; locale: string; subject: string; body: string }
/** `request_id` is made once per approval, so a retry never sends twice. */
export interface CampaignInput extends MarketingContentInput { request_id: string; audience: MarketingAudience; exclude_ticket_holders: boolean }
export interface ApiEmailPreview { from_name: string; from_email: string; reply_to: string | null; subject: string; html: string }
export type CampaignStopReason = 'ORGANIZER' | 'EVENT_CANCELLED' | 'EVENT_OVER' | 'EVENT_UNPUBLISHED' | 'COMPLAINTS'
export interface ApiCampaign {
  id: string; event: { id: string; slug: string; title: string; image_url: string | null }
  status: 'SENDING' | 'SENT' | 'STOPPED'; stop_reason: CampaignStopReason | null
  audience: MarketingAudience; category: string; exclude_ticket_holders: boolean; locale: string; subject: string; body: string
  recipients: number; sent: number; waiting: number; skipped: number; failed: number; complaints: number; /** Left through this email. */ opt_outs: number
  created_at: string; finished_at: string | null
}
