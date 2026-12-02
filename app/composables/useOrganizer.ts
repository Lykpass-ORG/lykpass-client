import { events } from '~/data/events'
import type { LykEvent } from '~/types'

export const ORG_NAME = 'Blue Hour Collective'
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
/** Events this (sample) organizer account owns. Reactive, so a newly published event appears at once. */
export const useOrgEvents = () => computed(() => events.filter((e) => e.organizer.name === ORG_NAME))

export const soldOf = (e: LykEvent) => e.tiers.reduce((s, t) => s + (t.capacity - t.remaining), 0)
export const capacityOf = (e: LykEvent) => e.tiers.reduce((s, t) => s + t.capacity, 0)
export const peopleCapacity = (e: LykEvent) => e.tiers.reduce((s, t) => s + t.capacity * t.groupSize, 0)
export const grossOf = (e: LykEvent) => e.tiers.reduce((s, t) => s + (t.capacity - t.remaining) * t.price, 0)
export const streamDefaults = (e: LykEvent): StreamSettings => ({ source: e.stream?.source ?? 'lykluk', fallbackLink: '', replayDays: e.stream?.replayDays ?? 0, sessionLimit: 1, joinOpens: e.stream?.joinOpensMinutesBefore ?? 30, scheduled: false })
