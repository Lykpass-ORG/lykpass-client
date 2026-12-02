import { events, cities } from '~/data/events'
import { isPublic } from '~/composables/useEventOps'
import type { Category, LykEvent, ParsedQuery, SearchHit, SearchSignal } from '~/types'

/**
 * UI prototype of AI-01. In production FastAPI turns the query into filters + a vector;
 * here a small deterministic parser stands in so the interaction is real.
 * Candidates are always drawn from the catalogue, and hard filters are enforced here, never by "AI".
 */
const catWords: Record<Category, RegExp> = {
  Music: /\b(jazz|concert|live music|band|gig|music|highlife)\b/,
  Nightlife: /\b(party|club|dj|afrobeats|nightlife|rave)\b/,
  'Food & Drink': /\b(food|brunch|dinner|tasting|drinks|palm wine)\b/,
  'Arts & Culture': /\b(art|gallery|theatre|culture|exhibit)\b/,
  Business: /\b(business|networking|founders?|startup)\b/,
  Tech: /\b(tech|ai|workshop|developers?|coding)\b/,
  Wellness: /\b(wellness|yoga|sound bath|meditation|breathwork)\b/,
  Comedy: /\b(comedy|stand-?up|laugh)\b/,
}
const vibeWords = ['chill', 'rooftop', 'beach', 'outdoor', 'family', 'sunset', 'date night', 'networking']

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000)

export function parseQuery(raw: string, now = new Date()): ParsedQuery {
  const q = raw.toLowerCase().trim()
  const signals: SearchSignal[] = []
  const out: ParsedQuery = { raw, keywords: [], signals }

  const city = cities.find((c) => q.includes(c.toLowerCase())) ?? (/\b(lekki|ikeja|yaba|victoria island|vi|ikoyi)\b/.test(q) ? 'Lagos' : undefined)
  if (city) { out.city = city; signals.push({ label: city, kind: 'city' }) }

  if (/\bfree\b/.test(q)) { out.free = true; out.maxPrice = 0; signals.push({ label: 'Free', kind: 'price' }) }
  else {
    const m = q.match(/(?:under|below|less than|max(?:imum)?|within|up to|<)\s*₦?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand)?/)
    if (m) {
      const n = parseFloat(m[1]!.replace(/,/g, '')) * (m[2] ? 1000 : 1)
      out.maxPrice = Math.round(n)
      signals.push({ label: `Under ₦${out.maxPrice.toLocaleString('en-NG')}`, kind: 'price' })
    }
  }

  const today = startOfDay(now)
  const dow = today.getDay() // 0 Sun
  if (/\btonight|today\b/.test(q)) { out.dateRange = { from: today, to: addDays(today, 1), label: 'Today' } }
  else if (/\btomorrow\b/.test(q)) { out.dateRange = { from: addDays(today, 1), to: addDays(today, 2), label: 'Tomorrow' } }
  else if (/\bthis weekend\b|\bweekend\b/.test(q)) {
    const sat = addDays(today, dow === 0 ? -1 : 6 - dow)
    out.dateRange = { from: dow === 0 ? today : sat, to: addDays(sat, 2), label: 'This weekend' }
  } else if (/\bnext week\b/.test(q)) {
    const mon = addDays(today, ((8 - dow) % 7) || 7)
    out.dateRange = { from: mon, to: addDays(mon, 7), label: 'Next week' }
  } else if (/\bthis week\b/.test(q)) { out.dateRange = { from: today, to: addDays(today, 7), label: 'This week' } }
  else if (/\bdecember|\bxmas|\bchristmas\b/.test(q)) {
    out.dateRange = { from: new Date(now.getFullYear(), 11, 1), to: new Date(now.getFullYear() + 1, 0, 1), label: 'December' }
  }
  if (out.dateRange) signals.push({ label: out.dateRange.label, kind: 'date' })

  for (const [cat, re] of Object.entries(catWords) as [Category, RegExp][]) {
    if (re.test(q)) { out.category = cat; signals.push({ label: cat, kind: 'category' }); break }
  }
  if (/\b(online|virtual|stream|livestream|watch from home)\b/.test(q)) { out.format = 'online'; signals.push({ label: 'Online', kind: 'format' }) }
  if (/\bparking\b/.test(q)) { out.parking = true; signals.push({ label: 'Parking', kind: 'feature' }) }

  for (const v of vibeWords) if (q.includes(v)) { out.keywords.push(v); signals.push({ label: v, kind: 'vibe' }) }
  const words = q.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !['this', 'that', 'with', 'under', 'near', 'events', 'something', 'somewhere', 'what', 'tonight', 'weekend', 'free'].includes(w))
  for (const w of words) if (!out.keywords.includes(w)) out.keywords.push(w)
  return out
}

export const cheapestOpen = (e: LykEvent) => {
  const open = e.tiers.filter((t) => t.remaining > 0)
  return open.length ? Math.min(...open.map((t) => t.price)) : Infinity
}
const isBookable = (e: LykEvent) => isPublic(e) && !e.salesPaused && !['ended', 'cancelled'].includes(e.status) && e.tiers.some((t) => t.remaining > 0)

export function searchEvents(p: ParsedQuery): SearchHit[] {
  const hits: SearchHit[] = []
  for (const e of events) {
    if (!isBookable(e)) continue
    if (p.city && e.city !== p.city && e.format === 'in-person') continue
    if (p.maxPrice !== undefined && cheapestOpen(e) > p.maxPrice) continue
    if (p.format === 'online' && e.format === 'in-person') continue
    if (p.parking && !e.parking) continue
    if (p.dateRange) {
      const s = new Date(e.startsAt)
      if (s < p.dateRange.from || s >= p.dateRange.to) continue
    }
    if (p.category && e.category !== p.category && !catWords[p.category].test(`${e.title} ${e.tags.join(' ')}`.toLowerCase())) continue

    const reasons: string[] = []
    let score = e.popularity / 10
    const hay = `${e.title} ${e.summary} ${e.tags.join(' ')} ${e.category}`.toLowerCase()
    if (p.strict && p.keywords.length && !p.keywords.some((k) => hay.includes(k))) continue
    for (const k of p.keywords) if (hay.includes(k)) { score += 8; reasons.push(`Matches “${k}”`) }
    if (p.city) reasons.push(`In ${e.city}`)
    if (p.maxPrice !== undefined) reasons.push(p.free ? 'Free to attend' : `From ₦${cheapestOpen(e).toLocaleString('en-NG')}, within budget`)
    if (p.dateRange) reasons.push(p.dateRange.label)
    if (p.parking) reasons.push('Parking available')
    if (p.category) reasons.push(e.category)
    if (!reasons.length) reasons.push(e.popularity > 80 ? 'Popular right now' : 'Upcoming')
    hits.push({ event: e, reasons: reasons.slice(0, 3), score })
  }
  return hits.sort((a, b) => b.score - a.score)
}

/** Follow-ups like "cheaper" or "somewhere with parking" refine the previous structured query. */
export function refine(prev: ParsedQuery, follow: string): ParsedQuery {
  const f = follow.toLowerCase()
  const next = parseQuery(`${prev.raw} ${follow}`)
  if (/\bcheaper|less expensive|budget\b/.test(f)) {
    const base = prev.maxPrice ?? Math.max(...searchEvents(prev).map((h) => cheapestOpen(h.event)).filter(isFinite), 0)
    next.maxPrice = Math.max(0, Math.floor((base * 0.6) / 500) * 500)
    next.signals = next.signals.filter((s) => s.kind !== 'price')
    next.signals.push({ label: `Under ₦${next.maxPrice.toLocaleString('en-NG')}`, kind: 'price' })
  }
  return next
}
