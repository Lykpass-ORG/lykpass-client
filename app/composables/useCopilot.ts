import { events } from '~/data/events'
import type { Category, EventFormat, LykEvent, TierPreset } from '~/types'
import { presetFor } from '~/data/tierPresets'

/** Prototype of AI-03 describe-to-draft (L1: the organizer edits and approves everything). */
export function draftFromBrief(brief: string) {
  const q = brief.toLowerCase()
  const cat: Category = /jazz|concert|band|music|gig|live music/.test(q) ? 'Music' : /party|club|dj|afrobeats|rave/.test(q) ? 'Nightlife' : /food|brunch|dinner|tasting|wine/.test(q) ? 'Food & Drink' : /comedy|stand-?up/.test(q) ? 'Comedy' : /workshop|tech|ai|developer|startup/.test(q) ? 'Tech' : /yoga|wellness|sound bath|run|fitness/.test(q) ? 'Wellness' : /art|gallery|theatre|exhibit/.test(q) ? 'Arts & Culture' : 'Business'
  const format: EventFormat = /hybrid/.test(q) ? 'hybrid' : /online|virtual|livestream|stream/.test(q) ? 'online' : 'in-person'
  const city = ['Lagos', 'Abuja', 'Port Harcourt'].find((c) => q.includes(c.toLowerCase())) ?? (format === 'online' ? 'Online' : '')
  const first = brief.trim().split(/[.\n]/)[0]!.replace(/\s+/g, ' ').slice(0, 60)
  const title = first.replace(/\b(a|an|the)\b\s+/i, '').replace(/^\w/, (c) => c.toUpperCase()).replace(/\s+(in|at|on|this|next)\s+.*$/i, '') || 'Untitled event'
  const adults = /bar|club|party|wine|cocktail|night|rooftop|afrobeats/.test(q)
  const stop = new Set(['with', 'this', 'that', 'from', 'about', 'event', 'night', 'will', 'have', 'there', 'their', 'lagos', 'abuja'])
  const tags = [...new Set(q.replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !stop.has(w)))].slice(0, 5)
  return {
    title,
    summary: `${title}${city && city !== 'Online' ? ` in ${city}` : ''}. Tickets are limited.`,
    description: `${brief.trim().replace(/\s+/g, ' ')}\n\nDoors, schedule and what's included are listed below. Tickets are limited, so book early. Every guest gets their own ticket by email.`,
    category: cat, tags, format, city, ageGuidance: adults ? '18+. Valid ID at the door.' : 'All ages.',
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
  if (comps.length < 2) return { price: null, comparables: comps, note: 'Not enough comparable events yet to suggest a price. Set your own.' }
  const sorted = [...comps].sort((a, b) => a.perPerson - b.perPerson)
  const mid = sorted[Math.floor(sorted.length / 2)]!.perPerson
  return { price: Math.round((mid * groupSize) / 500) * 500, comparables: sorted.slice(0, 4), note: `Median of ${comps.length} comparable ${category} tiers, per person, scaled to ${groupSize} ${groupSize === 1 ? 'person' : 'people'}. A suggestion, not a rule.` }
}

export interface DraftTier { uid: string; name: string; preset: TierPreset; groupSize: number; price: number; capacity: number; maxPerOrder: number; description: string }
let n = 0
export const newTier = (preset: TierPreset): DraftTier => {
  const d = presetFor(preset)
  return { uid: `d${++n}`, name: d?.name ?? '', preset, groupSize: d?.groupSize ?? 1, price: 0, capacity: 50, maxPerOrder: 4, description: d?.hint ?? '' }
}
