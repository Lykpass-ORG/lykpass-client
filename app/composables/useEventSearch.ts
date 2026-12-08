import { events, cities } from '~/data/events'
import { isPublic } from '~/composables/useEventOps'
import type { Category, LykEvent, ParsedQuery, SearchHit, SearchSignal } from '~/types'

/**
 * UI prototype of AI-01. In production FastAPI turns the query into filters + a vector;
 * here a small deterministic parser stands in so the interaction is real.
 * Candidates are always drawn from the catalogue, and hard filters are enforced here, never by "AI".
 *
 * Queries are lower-cased and stripped of accents before matching, so the patterns below are written
 * without accents and understand English, French, German and Spanish phrasings.
 */
const catWords: Record<Category, RegExp> = {
  Music: /\b(jazz|concerts?|live music|band|gig|music|highlife|musique|konzert|musik|live-?musik|musica|conciertos?)\b/,
  Nightlife: /\b(party|club|dj|afrobeats|nightlife|rave|fetes?|teuf|boite de nuit|discotheque|clubbing|feiern|nachtleben|fiesta|discoteca|vida nocturna)\b/,
  'Food & Drink': /\b(food|brunch|dinner|tasting|drinks|palm wine|cuisine|repas|diner|degustation|gastronomie|vin de palme|essen|abendessen|verkostung|palmwein|getranke|comida|cena|degustacion|bebidas|vino de palma|gastronomia)\b/,
  'Arts & Culture': /\b(art|gallery|theatre|culture|exhibit|galerie|exposition|expo|musee|kunst|kultur|ausstellung|theater|museum|arte|galeria|teatro|cultura|exposicion|museo)\b/,
  Business: /\b(business|networking|founders?|startups?|entrepreneurs?|fondateurs?|affaires|reseautage|grunder|unternehmer|negocios|emprendedores|fundadores)\b/,
  Tech: /\b(tech|ai|workshop|developers?|coding|ia|atelier|developpeurs?|programmation|technologie|ki|entwickler|programmieren|taller|desarrolladores|programacion|tecnologia)\b/,
  Wellness: /\b(wellness|yoga|sound bath|meditation|breathwork|bien-?etre|bain sonore|klangbad|achtsamkeit|atemarbeit|bienestar|meditacion|bano de sonido)\b/,
  Comedy: /\b(comedy|stand-?up|laugh|humour|humoriste|comedie|kabarett|lachen|comedia|humor|monologos)\b/,
}
/** Vibe words map to the English tag they match in the catalogue; the key also names the translated label. */
const vibeWords: { key: string; tag: string; re: RegExp }[] = [
  { key: 'chill', tag: 'chill', re: /\b(chill|tranquil\w*|detente|cosy|entspannt\w*|gemutlich\w*|relajad[oa]s?)\b/ },
  { key: 'rooftop', tag: 'rooftop', re: /rooftop|\btoit-?terrasse|dachterrasse|\bazotea|\bterraza/ },
  { key: 'beach', tag: 'beach', re: /\b(beach|plage|strand|playa)\b/ },
  { key: 'outdoor', tag: 'outdoor', re: /\b(outdoor|plein air|exterieur|open-?air|draussen|aire libre)\b/ },
  { key: 'family', tag: 'family', re: /\b(family|famille|familial|familie|familien|familia|familiar)\b/ },
  { key: 'sunset', tag: 'sunset', re: /\b(sunset|coucher de soleil|sonnenuntergang|atardecer|puesta de sol)\b/ },
  { key: 'dateNight', tag: 'date night', re: /\b(date night|en amoureux|rendez-vous|date-?abend|cita)\b/ },
  { key: 'networking', tag: 'networking', re: /\b(networking|reseautage|netzwerken)\b/ },
]

const freeRe = /\b(free|gratuit\w*|entree libre|kostenlos\w*|umsonst|gratis)\b/
// "under ₦20k", "moins de 15 000 ₦", "unter 15.000 ₦", "menos de 15 mil". A clock time ("bis zu 20 Uhr") is not a price.
const priceRe = /(?:under|below|less than|max(?:imum)?|within|up to|<|moins de|en dessous de|jusqu.?a|pas plus de|unter|weniger als|bis zu|hochstens|maximal|menos de|por debajo de|hasta|maximo|no mas de)\s*(?:₦|ngn)?\s*(\d+(?:[.,\s  ]\d{3})*(?:[.,]\d+)?)(?!\d|[.,\s  ]\d)(?:\s*(k|thousand|mille|tausend|mil)\b)?(?!\s*(?:uhr|h\b|:\d))/
const groupedRe = /^\d{1,3}(?:[.,\s  ]\d{3})+$/
const todayRe = /\b(tonight|today|ce soir|aujourd.?hui|heute|hoy|esta noche|esta manana|esta tarde)\b/
const tomorrowRe = /\b(tomorrow|demain|morgen|manana)\b/
const weekendRe = /\b(this weekend|weekend|week-end|wochenende|fin de semana|finde)\b/
const nextWeekRe = /\b(next week|semaine prochaine|prochaine semaine|nachste woche|kommende woche|proxima semana|semana que viene)\b/
const thisWeekRe = /\b(this week|cette semaine|diese woche|esta semana)\b/
const decemberRe = /\b(december|decembre|dezember|diciembre|xmas|christmas|noel|weihnachten|navidad)\b/
const onlineRe = /\b(online|virtual|stream|livestream|watch from home|en ligne|virtuel|a distance|depuis chez (?:moi|soi)|von zu hause|en linea|desde casa)\b/
const parkingRe = /\b(parking|parkplatz|parkplatze|parken|stationnement|aparcamiento|estacionamiento)\b/
const cheaperRe = /\bcheaper|less expensive|budget\b|moins cher|meilleur marche|\bgunstiger|\bbilliger|mas barato|mas economico|presupuesto/
const neighbourhoodRe = /\b(lekki|ikeja|yaba|victoria island|vi|ikoyi)\b/
const stopWords = new Set([
  'this', 'that', 'with', 'under', 'near', 'events', 'something', 'somewhere', 'what', 'tonight', 'weekend', 'free',
  'avec', 'pour', 'dans', 'moins', 'quelque', 'chose', 'evenements', 'evenement', 'soir', 'demain', 'semaine', 'prochaine', 'gratuit', 'cette', 'week', 'aujourd', 'ligne', 'soiree',
  'unter', 'etwas', 'heute', 'abend', 'morgen', 'woche', 'nachste', 'wochenende', 'kostenlos', 'veranstaltungen',
  'algo', 'menos', 'esta', 'este', 'noche', 'manana', 'semana', 'proxima', 'gratis', 'eventos', 'evento', 'cerca', 'finde',
])

/** Lower-case, strip accents and unify apostrophes so one pattern matches "décembre", "Décembre" and "decembre". */
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`]/g, "'").trim()
const parseAmount = (s: string) => (groupedRe.test(s) ? parseFloat(s.replace(/[.,\s  ]/g, '')) : parseFloat(s.replace(',', '.')))
const underLabel = (n: number) => tr('search.signal.under', { price: fmtNaira(n) })

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000)

export function parseQuery(raw: string, now = new Date()): ParsedQuery {
  const q = normalize(raw)
  const signals: SearchSignal[] = []
  const out: ParsedQuery = { raw, keywords: [], signals }

  const city = cities.find((c) => q.includes(c.toLowerCase())) ?? (neighbourhoodRe.test(q) ? 'Lagos' : undefined)
  if (city) { out.city = city; signals.push({ label: city, kind: 'city' }) }

  if (freeRe.test(q)) { out.free = true; out.maxPrice = 0; signals.push({ label: tr('search.signal.free'), kind: 'price' }) }
  else {
    const m = q.match(priceRe)
    if (m) {
      const n = parseAmount(m[1]!) * (m[2] ? 1000 : 1)
      if (Number.isFinite(n)) {
        out.maxPrice = Math.round(n)
        signals.push({ label: underLabel(out.maxPrice), kind: 'price' })
      }
    }
  }

  const today = startOfDay(now)
  const dow = today.getDay() // 0 Sun
  if (todayRe.test(q)) { out.dateRange = { from: today, to: addDays(today, 1), label: tr('search.date.today') } }
  else if (tomorrowRe.test(q)) { out.dateRange = { from: addDays(today, 1), to: addDays(today, 2), label: tr('search.date.tomorrow') } }
  else if (weekendRe.test(q)) {
    const sat = addDays(today, dow === 0 ? -1 : 6 - dow)
    out.dateRange = { from: dow === 0 ? today : sat, to: addDays(sat, 2), label: tr('search.date.thisWeekend') }
  } else if (nextWeekRe.test(q)) {
    const mon = addDays(today, ((8 - dow) % 7) || 7)
    out.dateRange = { from: mon, to: addDays(mon, 7), label: tr('search.date.nextWeek') }
  } else if (thisWeekRe.test(q)) { out.dateRange = { from: today, to: addDays(today, 7), label: tr('search.date.thisWeek') } }
  else if (decemberRe.test(q)) {
    out.dateRange = { from: new Date(now.getFullYear(), 11, 1), to: new Date(now.getFullYear() + 1, 0, 1), label: tr('search.date.december') }
  }
  if (out.dateRange) signals.push({ label: out.dateRange.label, kind: 'date' })

  for (const [cat, re] of Object.entries(catWords) as [Category, RegExp][]) {
    if (re.test(q)) { out.category = cat; signals.push({ label: categoryLabel(cat), kind: 'category' }); break }
  }
  if (onlineRe.test(q)) { out.format = 'online'; signals.push({ label: formatLabel('online'), kind: 'format' }) }
  if (parkingRe.test(q)) { out.parking = true; signals.push({ label: tr('search.signal.parking'), kind: 'feature' }) }

  for (const v of vibeWords) if (v.re.test(q) && !out.keywords.includes(v.tag)) { out.keywords.push(v.tag); signals.push({ label: tr(`search.vibe.${v.key}`), kind: 'vibe' }) }
  const words = q.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !stopWords.has(w))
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
    for (const k of p.keywords) if (hay.includes(k)) { score += 8; reasons.push(tr('search.reason.matches', { term: k })) }
    if (p.city) reasons.push(tr('search.reason.inCity', { city: e.city }))
    if (p.maxPrice !== undefined) reasons.push(p.free ? tr('search.reason.free') : tr('search.reason.withinBudget', { price: fmtNaira(cheapestOpen(e)) }))
    if (p.dateRange) reasons.push(p.dateRange.label)
    if (p.parking) reasons.push(tr('search.reason.parking'))
    if (p.category) reasons.push(categoryLabel(e.category))
    if (!reasons.length) reasons.push(e.popularity > 80 ? tr('search.reason.popular') : tr('search.reason.upcoming'))
    hits.push({ event: e, reasons: reasons.slice(0, 3), score })
  }
  return hits.sort((a, b) => b.score - a.score)
}

/** Follow-ups like "cheaper" or "somewhere with parking" refine the previous structured query. */
export function refine(prev: ParsedQuery, follow: string): ParsedQuery {
  const f = normalize(follow)
  const next = parseQuery(`${prev.raw} ${follow}`)
  if (cheaperRe.test(f)) {
    const base = prev.maxPrice ?? Math.max(...searchEvents(prev).map((h) => cheapestOpen(h.event)).filter(isFinite), 0)
    next.maxPrice = Math.max(0, Math.floor((base * 0.6) / 500) * 500)
    next.signals = next.signals.filter((s) => s.kind !== 'price')
    next.signals.push({ label: underLabel(next.maxPrice), kind: 'price' })
  }
  return next
}
