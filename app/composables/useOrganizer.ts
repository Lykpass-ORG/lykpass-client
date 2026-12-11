import type { LykEvent } from '~/types'

export interface StreamSettings { source: 'lykluk' | 'external'; fallbackLink: string; replayDays: number; sessionLimit: number; joinOpens: number; scheduled: boolean }
export interface GuestEntry { id: string; slug: string; name: string; email: string; note: string; code: string; addedAt: string }
export interface TeamMember { id: string; name: string; email: string; role: 'owner' | 'manager' | 'door'; status: 'active' | 'invited' }
export interface PayoutRequest { state: 'requested' | 'approved' | 'held'; at: number; note?: string }
export interface OrganizerState {
  lyklukLinked: boolean
  published: LykEvent[]
  streams: Record<string, StreamSettings>
  guests: GuestEntry[]
  /** code -> time checked in (ms). */
  checkins: Record<string, number>
  patches: Record<string, Record<string, unknown>>
  tierEdits: Record<string, Record<string, { price?: number; capacityAdd?: number }>>
  team: TeamMember[]
  role: TeamMember['role']
  payouts: Record<string, PayoutRequest>
  payoutAccount: 'none' | 'verified'
}
export const useOrganizer = () => useState<OrganizerState>('organizer', () => ({ lyklukLinked: false, published: [], streams: {}, guests: [], checkins: {}, patches: {}, tierEdits: {}, team: [{ id: 'm1', name: 'You', email: 'owner@blue-hour.example', role: 'owner', status: 'active' }], role: 'owner', payouts: {}, payoutAccount: 'none' }))
/** The id of the organizer being worked in: the chosen team, else the person's own organizer. */
export const useCurrentOrganizerId = () => {
  const auth = useAuth()
  return computed(() => auth.activeWorkspace.value?.organizer_id ?? auth.state.value.organizer?.id ?? null)
}
/**
 * Every event of the organizer being worked in, drafts included, newest first, read from the API in
 * the organizer's own view (see useMyEvents, which also holds the loading state and every change).
 */
export const useOrgEvents = () => useMyEvents().events
/** The same without drafts: for pages about events people can see or hold tickets for (attendees, marketing, streams, payouts). */
export const usePublicOrgEvents = () => {
  const all = useOrgEvents()
  return computed(() => all.value.filter((e) => e.status !== 'draft'))
}

export const soldOf = (e: LykEvent) => e.ticketsSold ?? e.tiers.reduce((s, t) => s + (t.sold ?? t.capacity - t.remaining), 0)
export const capacityOf = (e: LykEvent) => e.ticketsTotal ?? e.tiers.reduce((s, t) => s + t.capacity, 0)
export const peopleCapacity = (e: LykEvent) => e.tiers.reduce((s, t) => s + t.capacity * t.groupSize, 0)
export const grossOf = (e: LykEvent) => e.tiers.reduce((s, t) => s + (t.sold ?? t.capacity - t.remaining) * t.price, 0)
export const streamDefaults = (e: LykEvent): StreamSettings => ({ source: e.stream?.source ?? 'lykluk', fallbackLink: '', replayDays: e.stream?.replayDays ?? 0, sessionLimit: 1, joinOpens: e.stream?.joinOpensMinutesBefore ?? 30, scheduled: false })
