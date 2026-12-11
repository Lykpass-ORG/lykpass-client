import { reactive } from 'vue'
import type { Category, LykEvent } from '~/types'

/**
 * The event catalogue, read from the API (GET /events) when the app starts: see plugins/events.ts and
 * composables/useEvents.ts. Pages read it synchronously; the organizer's changes are written to the
 * API first and then replace the event here.
 */
export const events: LykEvent[] = reactive([])

/** Replace the whole catalogue (the app starting, or a refresh). */
export const setCatalogue = (list: LykEvent[]) => { events.splice(0, events.length, ...list) }
/** Add an event, or replace the one with the same id. */
export const upsertEvent = (e: LykEvent) => {
  const i = events.findIndex((x) => x.id === e.id)
  if (i >= 0) events.splice(i, 1, e)
  else events.push(e)
  return events[i >= 0 ? i : events.length - 1]!
}

/** Take an event out of the catalogue (it was deleted, or went back to a draft). */
export const removeEvent = (id: string) => {
  const i = events.findIndex((x) => x.id === id)
  if (i >= 0) events.splice(i, 1)
}

export const categories = [
  'Music', 'Nightlife', 'Food & Drink', 'Arts & Culture', 'Business', 'Tech', 'Wellness', 'Comedy', 'Sports', 'Film',
  'Fashion', 'Education', 'Family', 'Community', 'Charity', 'Faith', 'Gaming', 'Travel', 'Other',
] as const satisfies readonly Category[]
export const getEvent = (slug: string) => events.find((e) => e.slug === slug)
