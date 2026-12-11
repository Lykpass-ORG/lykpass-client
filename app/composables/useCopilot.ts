import { events } from '~/data/events'
import type { Category, EventFormat, LykEvent, TierPreset } from '~/types'
import { presetFor } from '~/data/tierPresets'

// Brief parsing is deterministic and works for English, French, German and Spanish phrasings.
// Plain substring tests on the lowercased brief (\b is ASCII-only, so accented stems are matched as substrings).
const catRules: [RegExp, Category][] = [
  [/jazz|concert|band|music|gig|live music|musique|konzert|musik|concierto|música|musica/, 'Music'],
  [/party|club|dj|afrobeats|rave|fête|boîte|discothèque|fiesta|discoteca/, 'Nightlife'],
  [/food|brunch|dinner|tasting|wine|dîner|diner|dégustation|degustation|\bvins?\b|cuisine|repas|\bessen\b|abendessen|verkostung|\bwein|\bcena\b|comida|degustación|degustacion|\bvinos?\b|gastronom/, 'Food & Drink'],
  [/comedy|stand-?up|comédie|comedie|humour|humoriste|komödie|komoedie|kabarett|comedia|monólogo|monologo/, 'Comedy'],
  [/workshop|tech|\bai\b|developer|startup|atelier|développeu|developpeu|entwickler|taller|desarrollador|hackathon|\bia\b|\bki\b|technolog|tecnolog/, 'Tech'],
  [/yoga|wellness|sound bath|\brun\b|running|fitness|bien-être|bien-etre|méditation|meditation|course à pied|bain sonore|klangbad|\blauf|bienestar|meditación|meditacion/, 'Wellness'],
  [/art|gallery|theatre|exhibit|galerie|théâtre|exposition|ausstellung|theater|kunst|galería|galeria|teatro|exposición|exposicion/, 'Arts & Culture'],
]
const hybridRe = /hybrid|hybride|híbrid|hibrid/
const onlineRe = /online|virtual|livestream|stream|en ligne|virtuel|en línea|en linea/
const adultsRe = /bar|club|party|wine|cocktail|night|rooftop|afrobeats|fête|boîte|\bvins?\b|nuit|soirée|wein|nacht|abend(?!essen)|dachterrasse|fiesta|\bvinos?\b|cóctel|coctel|noche|azotea|copas/
// English articles are stripped wherever the first one appears (original behaviour); French, German and Spanish ones only at the start.
const enArticleRe = /\b(a|an|the)\b\s+/i
const otherArticleRe = /^(?:(?:un|une|le|la|les|des|ein|eine|einen|der|die|das|el|los|las|una|unos|unas)\s+|l['’])/i
const placeTimeTailRe = /\s+(in|at|on|this|next|à|au|en|ce|cette|dans|am|im|auf|diesen|diese|nächsten|nächste|este|esta|el próximo|la próxima)\s+.*$/i
const firstLetterRe = /^\p{L}/u
const nonLetterRe = /[^\p{L} ]/gu
const stop = new Set(['with', 'this', 'that', 'from', 'about', 'event', 'night', 'will', 'have', 'there', 'their', 'lagos', 'abuja',
  'avec', 'pour', 'dans', 'cette', 'soirée', 'nuit', 'événement', 'evenement', 'sous', 'plus', 'entre',
  'eine', 'einen', 'einem', 'einer', 'nach', 'diesen', 'dieser', 'abend', 'nacht', 'veranstaltung', 'über', 'unter',
  'para', 'esta', 'este', 'noche', 'evento', 'unos', 'unas', 'sobre', 'entre', 'desde', 'hasta'])

/** Prototype of AI-03 describe-to-draft (L1: the organizer edits and approves everything). Boris writes the draft in the active language. */
export function draftFromBrief(brief: string) {
  const q = brief.toLowerCase()
  const cat: Category = catRules.find(([re]) => re.test(q))?.[1] ?? 'Business'
  const format: EventFormat = hybridRe.test(q) ? 'hybrid' : onlineRe.test(q) ? 'online' : 'in-person'
  const city = ['Lagos', 'Abuja', 'Port Harcourt'].find((c) => q.includes(c.toLowerCase())) ?? ''
  const first = brief.trim().split(/[.\n]/)[0]!.replace(/\s+/g, ' ').slice(0, 60)
  const title = first.replace(otherArticleRe, '').replace(enArticleRe, '').replace(firstLetterRe, (c) => c.toUpperCase()).replace(placeTimeTailRe, '') || tr('builder.copilot.untitled')
  const adults = adultsRe.test(q)
  const tags = [...new Set(q.replace(nonLetterRe, ' ').split(/\s+/).filter((w) => w.length > 3 && !stop.has(w)))].slice(0, 5)
  return {
    title,
    summary: city ? tr('builder.copilot.summaryCity', { title, city }) : tr('builder.copilot.summary', { title }),
    description: `${brief.trim().replace(/\s+/g, ' ')}\n\n${tr('builder.copilot.descriptionTail')}`,
    category: cat, tags, format, city, ageGuidance: tr(adults ? 'builder.defaults.ageAdults' : 'builder.defaults.ageAll'),
  }
}

export interface Comparable { event: string; tier: string; perPerson: number }
/** Price suggestion from comparable Lykpass events. Returns the comparables used so the organizer can judge them. */
export function suggestPrice(category: Category, groupSize: number, excludeSlug = ''): { price: number | null; comparables: Comparable[]; note: string } {
  const comps: Comparable[] = []
  for (const e of events as LykEvent[]) {
    if (e.slug === excludeSlug || e.category !== category || e.status === 'cancelled') continue
    for (const t of e.tiers) if (t.price > 0 && t.preset !== 'vip' && t.groupSize <= 3) comps.push({ event: e.title, tier: t.name, perPerson: Math.round(t.price / t.groupSize) })
  }
  if (comps.length < 2) return { price: null, comparables: comps, note: tr('builder.copilot.priceNoData') }
  const sorted = [...comps].sort((a, b) => a.perPerson - b.perPerson)
  const mid = sorted[Math.floor(sorted.length / 2)]!.perPerson
  return { price: Math.round((mid * groupSize) / 500) * 500, comparables: sorted.slice(0, 4), note: trn('builder.copilot.priceNote', groupSize, { count: comps.length, category: categoryLabel(category) }) }
}

/** A ticket tier as it is edited (the wizard, and the manage page's tier editor). Prices are in major units. */
export interface DraftTier {
  /** Stable key on this device. */ uid: string
  /** The API's id, once the tier is saved. */ id?: string
  name: string; preset: TierPreset; groupSize: number; price: number; capacity: number; minPerOrder: number; maxPerOrder: number; description: string; perks: string[]
  /** Kept off the event page (sold by direct link or at the door). */ hidden: boolean
  /** When sales open and close, as a date and clock time in the event's time zone. An empty date means no limit. */
  salesStartDate: string; salesStartTime: string; salesEndDate: string; salesEndTime: string
  /** Tickets already sold: 0 for a tier that isn't saved yet. */ sold: number
}
let n = 0
export const tierUid = () => `d${Date.now().toString(36)}${++n}`
/** A new tier from a preset. Its name, description and perks are copied in the active language and become the organizer's own text. */
export const newTier = (preset: TierPreset): DraftTier => {
  const d = presetFor(preset)
  return { uid: tierUid(), name: d?.name ?? '', preset, groupSize: d?.groupSize ?? 1, price: 0, capacity: 50, minPerOrder: 1, maxPerOrder: 4, description: d?.hint ?? '', perks: [...(d?.perks ?? [])], hidden: false, salesStartDate: '', salesStartTime: '09:00', salesEndDate: '', salesEndTime: '18:00', sold: 0 }
}
