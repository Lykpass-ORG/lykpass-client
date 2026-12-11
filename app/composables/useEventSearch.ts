import type { Category } from '~/types'
import type { DiscoverFilters } from '~/utils/discover'

/**
 * UI prototype of AI-01: a sentence in, the catalogue's filters out. In production FastAPI turns the
 * query into filters + a vector; here a small deterministic parser stands in so the interaction is real.
 * It only ever fills the same filters a person can set by hand (city, category, format, date, free)
 * plus the words left over, and GET /events applies them: nothing is decided by "AI".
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
  Sports: /\b(sports?|football|soccer|basketball|marathon|run|running|tournament|match|fussball|turnier|lauf|futbol|deportes?|torneo|carrera|tournoi|course)\b/,
  Film: /\b(films?|movies?|cinema|screening|premiere|kino|filmvorfuhrung|projection|cine|peliculas?|proyeccion|estreno)\b/,
  Fashion: /\b(fashion|runway|style|mode|defile|modenschau|moda|desfile|pasarela)\b/,
  Education: /\b(education|class|classes|course|lecture|seminar|training|cours|formation|conference|bildung|kurs|vortrag|schulung|educacion|clases?|curso|charla|formacion)\b/,
  Family: /\b(family|kids|children|famille|enfants|familie|kinder|familia|ninos|infantil)\b/,
  Community: /\b(community|meetup|neighbou?rhood|communaute|quartier|rencontre|nachbarschaft|treffen|comunidad|barrio|encuentro)\b/,
  Charity: /\b(charity|fundraiser|fundraising|donation|caritatif|collecte|benefiz|spenden|wohltatigkeit|benefico|solidario|recaudacion)\b/,
  Faith: /\b(faith|church|worship|gospel|prayer|eglise|culte|priere|kirche|gottesdienst|gebet|iglesia|culto|oracion|fe)\b/,
  Gaming: /\b(gaming|games?|esports?|lan party|jeux video|videospiele?|videojuegos)\b/,
  Travel: /\b(travel|trip|tour|excursion|getaway|voyage|sejour|reise|ausflug|viaje|escapada)\b/,
  // "Other" is never guessed from a query: it only matches when picked as a filter.
  Other: /(?!)/,
}
/** Vibe words map to the English tag events carry: when nothing else is left to search for, the tag is searched. */
const vibeWords: { tag: string; re: RegExp }[] = [
  { tag: 'chill', re: /\b(chill|tranquil\w*|detente|cosy|entspannt\w*|gemutlich\w*|relajad[oa]s?)\b/ },
  { tag: 'rooftop', re: /rooftop|\btoit-?terrasse|dachterrasse|\bazotea|\bterraza/ },
  { tag: 'beach', re: /\b(beach|plage|strand|playa)\b/ },
  { tag: 'outdoor', re: /\b(outdoor|plein air|exterieur|open-?air|draussen|aire libre)\b/ },
  { tag: 'family', re: /\b(family|famille|familial|familie|familien|familia|familiar)\b/ },
  { tag: 'sunset', re: /\b(sunset|coucher de soleil|sonnenuntergang|atardecer|puesta de sol)\b/ },
  { tag: 'date night', re: /\b(date night|en amoureux|rendez-vous|date-?abend|cita)\b/ },
  { tag: 'networking', re: /\b(networking|reseautage|netzwerken)\b/ },
]

const freeRe = /\b(free|gratuit\w*|entree libre|kostenlos\w*|umsonst|gratis)\b/
const todayRe = /\b(tonight|today|ce soir|aujourd.?hui|heute|hoy|esta noche|esta manana|esta tarde)\b/
const tomorrowRe = /\b(tomorrow|demain|morgen|manana)\b/
const weekendRe = /\b(this weekend|weekend|week-end|wochenende|fin de semana|finde)\b/
const nextWeekRe = /\b(next week|semaine prochaine|prochaine semaine|nachste woche|kommende woche|proxima semana|semana que viene)\b/
const thisWeekRe = /\b(this week|cette semaine|diese woche|esta semana)\b/
const decemberRe = /\b(december|decembre|dezember|diciembre|xmas|christmas|noel|weihnachten|navidad)\b/
const onlineRe = /\b(online|virtual|stream|livestream|watch from home|en ligne|virtuel|a distance|depuis chez (?:moi|soi)|von zu hause|en linea|desde casa)\b/

// Words that say nothing about the event itself: never searched for.
const stopWords = new Set([
  'the', 'and', 'for', 'this', 'that', 'with', 'near', 'events', 'event', 'something', 'somewhere', 'anything', 'what', 'things', 'thing', 'some', 'any', 'show', 'find', 'want', 'looking', 'around', 'night',
  'les', 'des', 'une', 'avec', 'pour', 'dans', 'sur', 'quelque', 'chose', 'evenements', 'evenement', 'soir', 'soiree', 'faire',
  'der', 'die', 'das', 'und', 'mit', 'fur', 'ein', 'eine', 'etwas', 'abend', 'veranstaltungen', 'veranstaltung',
  'los', 'las', 'una', 'con', 'por', 'para', 'que', 'del', 'algo', 'noche', 'eventos', 'evento', 'cerca', 'hacer',
])

/**
 * Lower-case, strip accents and unify apostrophes so one pattern matches "décembre", "Décembre" and
 * "decembre". Done a character at a time so a match's position is also its position in what was typed.
 */
const fold = (s: string) => s.split('').map((ch) => { const f = ch.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`]/g, "'"); return f.length === 1 ? f : ch }).join('')
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The filters a sentence asks for. `cityNames` are the cities with events (GET /events/cities).
 * Each part it understands becomes a filter and is taken out; the words left are searched for as typed.
 */
export function parseAsk(raw: string, cityNames: readonly string[], now = new Date()): DiscoverFilters {
  const typed = raw.normalize('NFC').trim()
  const q = fold(typed)
  const used = new Array<boolean>(typed.length).fill(false)
  const take = (re: RegExp) => { const m = re.exec(q); if (m) used.fill(true, m.index, m.index + m[0].length); return !!m }
  const out = noFilters()

  out.city = cityNames.find((c) => take(new RegExp(`(?<![a-z0-9])${escapeRe(fold(c))}(?![a-z0-9])`))) ?? ''
  out.free = take(freeRe)
  if (take(todayRe)) out.when = 'today'
  else if (take(tomorrowRe)) out.when = 'tomorrow'
  else if (take(weekendRe)) out.when = 'weekend'
  else if (take(nextWeekRe)) out.when = 'next-week'
  else if (take(thisWeekRe)) out.when = 'week'
  else if (take(decemberRe)) { out.from = `${now.getFullYear()}-12-01`; out.to = `${now.getFullYear()}-12-31` }
  for (const [cat, re] of Object.entries(catWords) as [Category, RegExp][]) if (take(re)) { out.category = cat; break }
  if (take(onlineRe)) out.format = 'online'
  const vibe = vibeWords.find((v) => take(v.re))

  const rest = typed.split('').map((ch, i) => (used[i] ? ' ' : ch)).join('')
  const words = rest.split(/[^\p{L}\p{N}'’-]+/u).filter((w) => w.length > 2 && !stopWords.has(fold(w)))
  out.q = (words.join(' ') || vibe?.tag || '').slice(0, 80)
  return out
}
