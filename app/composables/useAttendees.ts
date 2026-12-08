import type { LykEvent, Order } from '~/types'
import type { GuestEntry } from '~/composables/useOrganizer'

export interface AttendeeRow {
  code: string; name: string; email: string
  tierId: string; tierName: string
  party: string; partyLabel: string
  source: 'ticket' | 'guestlist' | 'sample'
  bookedBy?: string; note?: string
  status: 'valid' | 'refund-requested' | 'refunded'
}

const first = ['Ada', 'Bola', 'Chuka', 'Dayo', 'Emeka', 'Femi', 'Gozie', 'Halima', 'Ife', 'Jide', 'Kemi', 'Lola', 'Mide', 'Ngozi', 'Obi', 'Peju', 'Qudus', 'Remi', 'Sade', 'Tobi']
const last = ['Okafor', 'Adeyemi', 'Eze', 'Bello', 'Obi', 'Cole', 'Nwosu', 'Ibrahim', 'Balogun', 'Afolabi', 'Danjuma', 'Okoro']

/** Sample attendees so search, filters and group parties can be tried without buying tickets first. Labeled "Sample" in the UI. */
export function sampleAttendees(e: LykEvent): AttendeeRow[] {
  const out: AttendeeRow[] = []
  let n = 0
  for (const t of e.tiers) {
    const sold = t.capacity - t.remaining
    const units = Math.min(sold, t.groupSize > 1 ? 2 : 5)
    for (let u = 0; u < units; u++) {
      const party = `s-${e.slug}-${t.id}-${u}`
      const lead = `${first[(n + 3) % first.length]} ${last[(n * 5 + 1) % last.length]}`
      for (let p = 0; p < t.groupSize; p++, n++) {
        const f = first[(n * 7 + 2) % first.length]!, l = last[(n * 3 + p) % last.length]!
        out.push({ code: `SMP-${e.slug.slice(0, 3).toUpperCase()}-${String(n + 1).padStart(3, '0')}`, name: `${f} ${l}`, email: `${f}.${l}`.toLowerCase() + '@example.test', tierId: t.id, tierName: t.name,
          party, partyLabel: t.groupSize > 1 ? `${t.name} ${u + 1}` : t.name, source: 'sample', status: 'valid', bookedBy: t.groupSize > 1 ? lead : `${f} ${l}` })
      }
    }
  }
  return out
}

export function attendeeRowsFor(e: LykEvent, orders: Order[], guests: GuestEntry[]): AttendeeRow[] {
  const real: AttendeeRow[] = orders.filter((o) => o.eventSlug === e.slug).flatMap((o) => o.attendees.map((a) => ({
    code: a.code, name: a.name, email: a.email, tierId: o.tierId, tierName: o.tierName, party: `${o.id}#${a.group}`, partyLabel: o.groupSize > 1 || o.qty > 1 ? `${o.tierName} ${a.group}` : o.tierName, source: 'ticket' as const, bookedBy: o.buyer.name, status: (o.status === 'paid' ? 'valid' : o.status) as AttendeeRow['status'],
  })))
  const gl = tr('org.attendees.guestList')
  const list: AttendeeRow[] = guests.filter((g) => g.slug === e.slug).map((g) => ({ code: g.code, name: g.name, email: g.email, tierId: 'guestlist', tierName: gl, party: g.id, partyLabel: gl, source: 'guestlist' as const, note: g.note, status: 'valid' as const }))
  return [...real, ...sampleAttendees(e), ...list]
}
