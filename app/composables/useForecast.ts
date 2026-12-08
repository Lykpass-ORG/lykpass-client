import type { LykEvent } from '~/types'

export interface Forecast {
  enough: boolean
  reason?: string
  sold: number
  capacity: number
  past: { d: number; v: number }[]
  future: { d: number; lo: number; mid: number; hi: number }[]
  finalLo: number; finalMid: number; finalHi: number
  confidence: 'Low' | 'Medium' | 'High'
}

/**
 * Prototype of AI-03 forecasting. Real forecasts come from a trained model and later actuals;
 * this fits a simple pace-based curve over sample sales so the range, confidence label and
 * "insufficient data" state behave as specified. Always labeled as an estimate.
 */
export function forecastFor(e: LykEvent, onSaleDays = 28): Forecast {
  const capacity = e.tiers.reduce((s, t) => s + t.capacity, 0)
  const sold = e.tiers.reduce((s, t) => s + (t.capacity - t.remaining), 0)
  const daysLeft = Math.max(1, Math.round((+new Date(e.startsAt) - Date.now()) / 86400000))
  if (sold < 20) return { enough: false, reason: tr('builder.forecast.notEnough'), sold, capacity, past: [], future: [], finalLo: 0, finalMid: 0, finalHi: 0, confidence: 'Low' }
  const past: Forecast['past'] = []
  for (let i = 0; i <= onSaleDays; i++) past.push({ d: i - onSaleDays, v: Math.round(sold * Math.pow(i / onSaleDays, 1.6)) })
  const pace = (sold - past[onSaleDays - 3]!.v) / 3 // tickets per day over the last 3 days
  const confidence: Forecast['confidence'] = sold > 300 ? 'High' : sold > 80 ? 'Medium' : 'Low'
  const spread = confidence === 'High' ? 0.12 : confidence === 'Medium' ? 0.2 : 0.32
  const future: Forecast['future'] = []
  for (let d = 0; d <= daysLeft; d++) {
    const grow = pace * d * (1 + 0.9 * (d / daysLeft)) // sales tend to accelerate close to the event
    const mid = Math.min(capacity, sold + grow)
    future.push({ d, mid: Math.round(mid), lo: Math.round(Math.min(capacity, sold + grow * (1 - spread * 2))), hi: Math.round(Math.min(capacity, sold + grow * (1 + spread * 2))) })
  }
  const last = future[future.length - 1]!
  return { enough: true, sold, capacity, past, future, finalLo: last.lo, finalMid: last.mid, finalHi: last.hi, confidence }
}

/** Display label for a forecast confidence ("Low" / "Faible" / ...); `level: true` gives the lowercase in-sentence form. */
export const confidenceLabel = (c: Forecast['confidence'], level = false) => tr(`builder.forecast.${level ? 'level' : 'confidence'}.${c.toLowerCase()}`)

export function attendanceFor(e: LykEvent, expectedSold: number) {
  const cheapest = Math.min(...e.tiers.map((t) => t.price))
  let rate = cheapest === 0 ? 0.65 : cheapest < 5000 ? 0.72 : cheapest < 20000 ? 0.82 : 0.88
  if (e.format === 'online') rate -= 0.1
  const people = Math.round(expectedSold * (e.tiers.reduce((s, t) => s + t.groupSize * (t.capacity - t.remaining), 0) / Math.max(1, e.tiers.reduce((s, t) => s + (t.capacity - t.remaining), 0))))
  return { lo: Math.round((rate - 0.05) * 100), hi: Math.round((rate + 0.05) * 100), people: Math.round(people * rate), scanners: Math.max(1, Math.ceil((people * rate) / 300)) }
}
