import { events } from '~/data/events'

/** Prototype persistence: keep the cart for the tab and orders on this device so a refresh doesn't lose them. */
export default defineNuxtPlugin(() => {
  const cart = useCart()
  const orders = useOrders()
  const load = <T>(store: Storage, key: string): T | null => {
    try { const v = store.getItem(key); return v ? (JSON.parse(v) as T) : null } catch { return null }
  }
  const save = (store: Storage, key: string, v: unknown) => { try { store.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }

  const c = load<typeof cart.value>(sessionStorage, 'lyk-cart')
  if (c) cart.value = c
  const o = load<typeof orders.value>(localStorage, 'lyk-orders')
  if (o) orders.value = o.filter((x) => Array.isArray((x as { attendees?: unknown }).attendees))
  const priv = usePrivacy()
  const pv = load<typeof priv.value>(localStorage, 'lyk-privacy')
  if (pv) priv.value = pv
  watch(priv, (v) => save(localStorage, 'lyk-privacy', v), { deep: true })
  const org = useOrganizer()
  const og = load<typeof org.value>(localStorage, 'lyk-org')
  if (og) {
    const base = org.value
    org.value = { ...base, lyklukLinked: !!og.lyklukLinked, published: og.published ?? [], streams: og.streams ?? {}, guests: og.guests ?? [],
      checkins: Object.fromEntries(Object.entries(og.checkins ?? {}).map(([k, v]) => [k, typeof v === 'number' ? v : Date.now()])),
      patches: og.patches ?? {}, tierEdits: og.tierEdits ?? {}, team: og.team?.length ? og.team : base.team, role: og.role ?? 'owner', payouts: og.payouts ?? {}, payoutAccount: og.payoutAccount ?? 'none' }
    for (const ev of org.value.published) if (!events.some((x) => x.slug === ev.slug)) events.push(ev)
    for (const [slug, patch] of Object.entries(org.value.patches)) { const e = events.find((x) => x.slug === slug); if (e) Object.assign(e, patch) }
    for (const [slug, eds] of Object.entries(org.value.tierEdits)) {
      const e = events.find((x) => x.slug === slug)
      if (!e) continue
      for (const [id, ed] of Object.entries(eds)) { const t = e.tiers.find((x) => x.id === id); if (!t) continue; if (ed.price !== undefined) t.price = ed.price; if (ed.capacityAdd) { t.capacity += ed.capacityAdd; t.remaining += ed.capacityAdd } }
    }
  }
  applyInventory(orders.value)
  for (const sc of ['org', 'attendee'] as const) {
    const acc = useAccount(sc)
    const v = load<typeof acc.value>(localStorage, `lyk-acct-${sc}`)
    if (v) acc.value = { ...acc.value, ...v, twoFa: v.twoFa ?? acc.value.twoFa, notif: { ...acc.value.notif, ...(v.notif ?? {}) } }
    watch(acc, (x) => save(localStorage, `lyk-acct-${sc}`, x), { deep: true })
  }
  const sv = useSaved()
  const svl = load<string[]>(localStorage, 'lyk-saved')
  if (Array.isArray(svl)) sv.value = svl
  watch(sv, (v) => save(localStorage, 'lyk-saved', v), { deep: true })
  const flags = useAiFlags()
  const fl = load<typeof flags.value>(localStorage, 'lyk-ai-flags')
  if (fl) flags.value = { ...flags.value, ...fl }
  watch(flags, (v) => save(localStorage, 'lyk-ai-flags', v), { deep: true })
  watch(org, (v) => save(localStorage, 'lyk-org', v), { deep: true })
  watch(cart, (v) => save(sessionStorage, 'lyk-cart', v), { deep: true })
  watch(orders, (v) => save(localStorage, 'lyk-orders', v), { deep: true })
})
