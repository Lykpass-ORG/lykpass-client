export const naira = (n: number) => (n === 0 ? 'Free' : `₦${n.toLocaleString('en-NG')}`)

const tz = 'Africa/Lagos'
export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-NG', { timeZone: tz, ...opts }).format(new Date(iso))
export const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat('en-NG', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)).replace(/\s/g, '').toLowerCase()
export const priceFrom = (tiers: { price: number; remaining: number }[]) => {
  const open = tiers.filter((t) => t.remaining > 0)
  return open.length ? Math.min(...open.map((t) => t.price)) : null
}
