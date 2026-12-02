import { reactive } from 'vue'
import type { LykEvent } from '~/types'

/** Sample catalogue for the UI prototype. In production every field is read from PostgreSQL via the API. */
export const events: LykEvent[] = reactive([
  {
    id: 'evt_001', slug: 'rooftop-jazz-night-lagos', title: 'Rooftop Jazz Night', summary: 'Live quartet, small plates and the Lagos skyline after dark.',
    description: 'An intimate evening of live jazz on a Victoria Island rooftop. Four sets from a resident quartet with guest vocalists, paired with a tasting menu of small plates. Doors open at 6:30pm; seating is first come, first served within your ticket area.',
    category: 'Music', tags: ['jazz', 'live music', 'rooftop', 'chill', 'date night'], format: 'in-person', status: 'scheduled', city: 'Lagos', venue: 'The Skyline Terrace', address: '14 Adetokunbo Ademola St, Victoria Island',
    startsAt: '2026-12-05T18:30:00+01:00', endsAt: '2026-12-05T22:30:00+01:00', image: '/images/live-singer.jpg',
    organizer: { name: 'Blue Hour Collective', verified: true, events: 12 }, ageGuidance: '18+. Valid ID at the door.', refundPolicy: 'Full refund up to 7 days before the event; 50% refund up to 48 hours before; none after.', parking: true, popularity: 86,
    tiers: [
      { id: 't1', name: 'General', preset: 'individual', groupSize: 1, capacity: 151, description: 'Standing and shared tables', price: 8000, remaining: 74, maxPerOrder: 6, perks: ['Entry', 'Welcome drink'] },
      { id: 't2', name: 'Table for two', preset: 'duo', groupSize: 2, capacity: 89, description: 'Reserved table near the stage', price: 18000, remaining: 12, maxPerOrder: 2, perks: ['Reserved seating', 'Small-plates sampler', 'Welcome drinks'] },
    ],
  },
  {
    id: 'evt_002', slug: 'afrobeats-sunset-session', title: 'Afrobeats Sunset Session', summary: 'Golden-hour DJs on the beach, with food stalls and a late set.',
    description: 'Four DJs, one beachfront and a sunset worth arriving early for. Food vendors, a cocktail bar and a late-night closing set. Bring sunscreen and comfortable shoes.',
    category: 'Nightlife', tags: ['afrobeats', 'beach', 'dj', 'party', 'sunset'], format: 'in-person', status: 'scheduled', city: 'Lagos', venue: 'Elegushi Beach Club', address: 'Ikate, Lekki',
    startsAt: '2026-12-06T16:00:00+01:00', endsAt: '2026-12-07T01:00:00+01:00', image: '/images/party-crowd.jpg',
    organizer: { name: 'Sunset Sessions', verified: true, events: 7 }, ageGuidance: '18+. Valid ID at the door.', refundPolicy: 'Refunds up to 72 hours before the event. Weather delays are rescheduled, not refunded.', parking: true, popularity: 93,
    tiers: [
      { id: 't1', name: 'Early bird', preset: 'individual', groupSize: 1, capacity: 84, description: 'Limited allocation', price: 12000, remaining: 0, maxPerOrder: 6, perks: ['Entry'] },
      { id: 't2', name: 'Regular', preset: 'individual', groupSize: 1, capacity: 294, description: 'General entry', price: 15000, remaining: 210, maxPerOrder: 8, perks: ['Entry', 'Free first drink'] },
      { id: 't4', name: 'Group of 5', preset: 'group-5', groupSize: 5, capacity: 60, description: 'Five entries, one booking', price: 65000, remaining: 40, maxPerOrder: 4, perks: ['5 entries', 'Free first drink each'] },
      { id: 't3', name: 'VIP cabana', preset: 'table', groupSize: 6, capacity: 38, description: 'Shaded cabana for up to 6', price: 150000, remaining: 5, maxPerOrder: 1, perks: ['Cabana for 6', 'Bottle service', 'Dedicated host'] },
    ],
  },
  {
    id: 'evt_003', slug: 'lagos-founders-breakfast', title: 'Lagos Founders Breakfast', summary: 'Early-stage founders, one long table and honest talk about raising.',
    description: 'A small-format breakfast for founders building in West Africa. Two short talks on fundraising and hiring, then open tables. Capacity is capped at 60 to keep it conversational.',
    category: 'Business', tags: ['startups', 'networking', 'founders', 'breakfast'], format: 'in-person', status: 'scheduled', city: 'Lagos', venue: 'CcHUB Yaba', address: '294 Herbert Macaulay Way, Yaba',
    startsAt: '2026-12-09T08:00:00+01:00', endsAt: '2026-12-09T11:00:00+01:00', image: '/images/organizer-orange.jpg',
    organizer: { name: 'Founders Table', verified: true, events: 21 }, ageGuidance: 'All ages.', refundPolicy: 'Full refund up to 48 hours before the event.', parking: false, popularity: 61,
    tiers: [{ id: 't1', name: 'Founder', preset: 'individual', groupSize: 1, capacity: 60, description: 'Includes breakfast', price: 5000, remaining: 31, maxPerOrder: 2, perks: ['Breakfast', 'Attendee directory'] }],
  },
  {
    id: 'evt_004', slug: 'abuja-comedy-live', title: 'Abuja Comedy Live', summary: 'Five comedians, one headliner, zero filler.',
    description: 'A stand-up night with four rising acts and a headliner. Food and drinks are available from the venue bar.',
    category: 'Comedy', tags: ['stand-up', 'comedy', 'laughs'], format: 'in-person', status: 'scheduled', city: 'Abuja', venue: 'Transcorp Hilton Ballroom', address: 'Maitama',
    startsAt: '2026-12-12T19:00:00+01:00', endsAt: '2026-12-12T22:00:00+01:00', image: '/images/crowd-golden.jpg',
    organizer: { name: 'Laugh Capital', verified: false, events: 3 }, ageGuidance: '16+.', refundPolicy: 'No refunds, but tickets can be transferred until 2 hours before doors.', parking: true, popularity: 72,
    tiers: [
      { id: 't1', name: 'Regular', preset: 'individual', groupSize: 1, capacity: 245, description: 'Open seating', price: 10000, remaining: 180, maxPerOrder: 6, perks: ['Entry'] },
      { id: 't3', name: 'Trio', preset: 'trio', groupSize: 3, capacity: 60, description: 'Three seats together', price: 27000, remaining: 36, maxPerOrder: 4, perks: ['3 seats together'] },
      { id: 't2', name: 'Front row', preset: 'individual', groupSize: 1, capacity: 89, description: 'First three rows', price: 25000, remaining: 24, maxPerOrder: 4, perks: ['Front row', 'Meet and greet'] },
    ],
  },
  {
    id: 'evt_005', slug: 'ph-food-and-palm-wine-fair', title: 'Port Harcourt Food and Palm Wine Fair', summary: 'Forty vendors, live highlife and a cooking stage.',
    description: 'A daytime food fair with regional kitchens, a palm wine garden and a cooking stage with live demos. Family friendly until 6pm.',
    category: 'Food & Drink', tags: ['food', 'family', 'highlife', 'outdoor'], format: 'in-person', status: 'scheduled', city: 'Port Harcourt', venue: 'Pleasure Park', address: 'Ordinance Rd',
    startsAt: '2026-12-13T12:00:00+01:00', endsAt: '2026-12-13T21:00:00+01:00', image: '/images/waxprint-dancers.jpg',
    organizer: { name: 'South-South Eats', verified: true, events: 5 }, ageGuidance: 'All ages. Alcohol sold to 18+.', refundPolicy: 'Full refund up to 7 days before the event.', parking: true, popularity: 58,
    tiers: [
      { id: 't1', name: 'Entry', preset: 'individual', groupSize: 1, capacity: 952, description: 'Day pass', price: 2000, remaining: 900, maxPerOrder: 10, perks: ['Entry'] },
      { id: 't2', name: 'Tasting pass', preset: 'individual', groupSize: 1, capacity: 192, description: 'Entry plus 8 tasting tokens', price: 7500, remaining: 140, maxPerOrder: 6, perks: ['Entry', '8 tasting tokens'] },
    ],
  },
  {
    id: 'evt_006', slug: 'build-with-ai-online-workshop', title: 'Build with AI: Online Workshop', summary: 'Ship a working AI feature in three hours. Live and ticket-gated.',
    description: 'A hands-on workshop for developers. Follow along live, ask questions in the stream chat and get the repo afterwards. A replay is available to ticket holders for 7 days.',
    category: 'Tech', tags: ['ai', 'workshop', 'developers', 'online'], format: 'online', status: 'starting-soon', city: 'Online', venue: 'Lykluk Live', address: 'Join from your ticket',
    startsAt: '2026-12-03T17:00:00+01:00', endsAt: '2026-12-03T20:00:00+01:00', image: '/images/dance-floor.jpg',
    organizer: { name: 'Blue Hour Collective', verified: true, events: 18 }, ageGuidance: 'All ages.', refundPolicy: 'Full refund up to 24 hours before the stream starts.', parking: false, popularity: 77,
    stream: { source: 'lykluk', joinOpensMinutesBefore: 30, replayDays: 7 },
    tiers: [
      { id: 't1', name: 'Live access', preset: 'individual', groupSize: 1, capacity: 469, description: 'Watch live and ask questions', price: 3000, remaining: 400, maxPerOrder: 3, perks: ['Live stream', 'Repo access'] },
      { id: 't2', name: 'Live + replay', preset: 'individual', groupSize: 1, capacity: 469, description: 'Plus 7-day replay', price: 4500, remaining: 400, maxPerOrder: 3, perks: ['Live stream', 'Repo access', '7-day replay'] },
    ],
  },
  {
    id: 'evt_007', slug: 'sunday-sound-bath-and-brunch', title: 'Sunday Sound Bath and Brunch', summary: 'Slow morning: breathwork, a sound bath and a long brunch.',
    description: 'Ninety minutes of guided breathwork and a live sound bath, followed by a plated brunch. Mats are provided.',
    category: 'Wellness', tags: ['wellness', 'brunch', 'chill', 'sound bath'], format: 'in-person', status: 'scheduled', city: 'Abuja', venue: 'The Garden House', address: 'Wuse II',
    startsAt: '2026-12-06T09:30:00+01:00', endsAt: '2026-12-06T13:00:00+01:00', image: '/images/portrait-orange-blazer.jpg',
    organizer: { name: 'Stillpoint', verified: true, events: 9 }, ageGuidance: '16+.', refundPolicy: 'Refund up to 72 hours before the event.', parking: true, popularity: 49,
    tiers: [{ id: 't1', name: 'Session and brunch', preset: 'individual', groupSize: 1, capacity: 60, description: 'Mat, sound bath, brunch', price: 14000, remaining: 22, maxPerOrder: 4, perks: ['Mat provided', 'Plated brunch'] }],
  },
  {
    id: 'evt_008', slug: 'detty-december-main-stage', title: 'Detty December: Main Stage', summary: 'The big one: three headliners and an open-air main stage.',
    description: 'Lykpass sample listing for a festival-scale night. Three headline sets, a second stage for local acts and a food court. Gates open at 3pm.',
    category: 'Music', tags: ['festival', 'afrobeats', 'headliners', 'outdoor'], format: 'hybrid', status: 'scheduled', city: 'Lagos', venue: 'Eko Atlantic Arena', address: 'Eko Atlantic City',
    startsAt: '2026-12-26T15:00:00+01:00', endsAt: '2026-12-27T02:00:00+01:00', image: '/images/festival-stage.jpg',
    organizer: { name: 'Blue Hour Collective', verified: true, events: 14 }, ageGuidance: '18+. Valid ID at the door.', refundPolicy: 'Refunds up to 14 days before the event. Tickets are transferable until gates open.', parking: true, popularity: 98,
    stream: { source: 'lykluk', joinOpensMinutesBefore: 30, replayDays: 14 },
    tiers: [
      { id: 't1', name: 'Regular', preset: 'individual', groupSize: 1, capacity: 1888, description: 'General admission', price: 35000, remaining: 1800, maxPerOrder: 6, perks: ['Entry'] },
      { id: 't2', name: 'Virtual pass', preset: 'individual', groupSize: 1, capacity: 5088, description: 'Watch the main stage live', price: 6500, remaining: 5000, maxPerOrder: 4, perks: ['Live stream', '14-day replay'] },
      { id: 't3', name: 'VIP', preset: 'vip', groupSize: 1, capacity: 95, description: 'Elevated viewing and lounge', price: 120000, remaining: 60, maxPerOrder: 4, perks: ['Elevated viewing', 'Lounge', 'Fast-track entry'] },
    ],
  },
])

export const cities = ['Lagos', 'Abuja', 'Port Harcourt'] as const
export const categories = ['Music', 'Nightlife', 'Food & Drink', 'Arts & Culture', 'Business', 'Tech', 'Wellness', 'Comedy'] as const
export const getEvent = (slug: string) => events.find((e) => e.slug === slug)
