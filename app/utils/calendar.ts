import type { LykEvent } from '~/types'

/* Links and files that hand an event to someone's calendar or map. Times are sent as UTC instants. */

type CalendarEvent = Pick<LykEvent, 'id' | 'title' | 'summary' | 'status' | 'format' | 'venue' | 'address' | 'city' | 'startsAt' | 'endsAt' | 'timezone'>

/** "20261205T180000Z": an instant as iCalendar and Google Calendar write it. */
const stamp = (at: string | Date) => new Date(at).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
/** Venue, street and city in one line; empty for an online event with no venue. */
export const fullAddress = (e: Pick<LykEvent, 'venue' | 'address' | 'city'>) => [e.venue, e.address, e.city].map((s) => s.trim()).filter(Boolean).join(', ')

/** A maps search for the venue: no map SDK, the visitor's own maps app or site opens it. */
export const mapsUrl = (e: Pick<LykEvent, 'venue' | 'address' | 'city' | 'latitude' | 'longitude' | 'placeId'>) => {
  // The pin the organizer picked beats a search for the address: it opens the exact place.
  if (typeof e.latitude === 'number' && typeof e.longitude === 'number') return `https://www.google.com/maps/search/?api=1&query=${e.latitude},${e.longitude}${e.placeId ? `&query_place_id=${encodeURIComponent(e.placeId)}` : ''}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(e))}`
}

export const googleCalendarUrl = (e: CalendarEvent, url: string) => {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${stamp(e.startsAt)}/${stamp(e.endsAt)}`, details: [e.summary, url].filter(Boolean).join('\n\n'), ctz: e.timezone })
  const place = fullAddress(e) || (e.format === 'online' ? url : '')
  if (place) q.set('location', place)
  return `https://calendar.google.com/calendar/render?${q}`
}

// RFC 5545 §3.3.11: backslash, semicolon and comma are escaped, a line break is written "\n".
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, (c) => `\\${c}`)
// §3.1: no line is longer than 75 octets; a longer one continues on the next line after one space.
const fold = (line: string) => {
  const enc = new TextEncoder()
  const out: string[] = []
  let cur = ''
  let size = 0
  for (const ch of line) {
    const n = enc.encode(ch).length
    if (size + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0 }
    cur += ch
    size += n
  }
  out.push(cur)
  return out.join('\r\n ')
}

/** The event as an .ics file's text, for calendars that import one (Apple Calendar, Outlook). */
export function eventIcs(e: CalendarEvent, url: string, now = new Date()): string {
  const place = fullAddress(e) || (e.format === 'online' ? url : '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lykpass//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.id}@lykpass.com`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(e.startsAt)}`,
    `DTEND:${stamp(e.endsAt)}`,
    `SUMMARY:${text(e.title)}`,
    `DESCRIPTION:${text([e.summary, url].filter(Boolean).join('\n\n'))}`,
    ...(place ? [`LOCATION:${text(place)}`] : []),
    `URL:${url}`,
    `STATUS:${e.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n'
}
