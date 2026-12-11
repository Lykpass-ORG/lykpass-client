/**
 * A coupon that came with a link (`/events/<slug>?code=EARLY20`, or the organizer's page when it works for
 * all their events). The code is kept for this visit, for that organizer only, and filled in at checkout,
 * so nobody has to remember or type it. The API decides there whether it can be used.
 */
const STORE = 'lykpass:coupon'
const CODE = /^[A-Z0-9][A-Z0-9_-]{2,23}$/

/** A code as it is kept: upper case, no spaces. */
export const couponCode = (typed: string) => typed.replace(/\s+/g, '').toUpperCase()
export const isCouponCode = (code: string) => CODE.test(code)

export function useCouponLink() {
  const kept = useState<{ code: string; organizer: string } | null>('coupon-link', () => null)
  const save = () => {
    try { if (kept.value) sessionStorage.setItem(STORE, JSON.stringify(kept.value)); else sessionStorage.removeItem(STORE) } catch { /* private mode: it still lasts until a reload */ }
  }
  const read = () => {
    if (kept.value || !import.meta.client) return
    try {
      const v = JSON.parse(sessionStorage.getItem(STORE) ?? 'null')
      if (v && typeof v.code === 'string' && isCouponCode(v.code) && typeof v.organizer === 'string') kept.value = { code: v.code, organizer: v.organizer }
    } catch { /* nothing kept */ }
  }
  /** The code kept for this organizer's events, or ''. */
  const codeFor = (organizer: string | undefined) => { read(); return organizer && kept.value?.organizer === organizer ? kept.value.code : '' }
  const keep = (code: string, organizer: string) => { kept.value = { code, organizer }; save() }
  const forget = () => { kept.value = null; save() }
  return { codeFor, keep, forget }
}
