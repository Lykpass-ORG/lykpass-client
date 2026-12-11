/**
 * Keys that open orders bought without an account (the API's `X-Order-Key`; lykpass-api `orders/access.py`).
 * The API hands one out when the order is placed, and puts it in every link it emails (`/orders/<id>?key=`).
 * This device keeps them in localStorage, so the order, its tickets and its receipt open again later, and
 * "Find my tickets" can list them. A key opens that one order and nothing else.
 */
const STORE = 'lykpass:order-keys'
const MAX = 50

interface Kept { key: string; event: string; at: number }

const read = (): Record<string, Kept> => {
  if (!import.meta.client) return {}
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch { return {} }
}
const write = (all: Record<string, Kept>) => {
  // Newest first, and never more than MAX: an old key is still in its email.
  const kept = Object.entries(all).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX)
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(kept))) } catch { /* private mode: the link still works */ }
}

/** The key that opens this order on this device, if there is one. */
export const orderKey = (orderId: string): string | null => read()[orderId]?.key ?? null

/** Keep an order's key (from placing it, or from a link in an email). */
export const rememberOrderKey = (orderId: string, key: string, eventId = '') => {
  if (!key || key.length > 64) return
  const all = read()
  all[orderId] = { key, event: eventId || all[orderId]?.event || '', at: Date.now() }
  write(all)
}

export const forgetOrderKey = (orderId: string) => {
  const all = read()
  if (!(orderId in all)) return
  delete all[orderId]
  write(all)
}

/** Orders opened on this device without an account, newest first. */
export const keptOrders = () => Object.entries(read()).sort(([, a], [, b]) => b.at - a.at).map(([id, v]) => ({ id, event: v.event, at: v.at }))

/** The headers that open an order: its key, when this device has one. */
export const orderKeyHeaders = (orderId: string): Record<string, string> | undefined => {
  const key = orderKey(orderId)
  return key ? { 'X-Order-Key': key } : undefined
}
