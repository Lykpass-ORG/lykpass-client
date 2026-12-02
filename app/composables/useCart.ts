export interface CartLine { tierId: string; qty: number }
/** Selected tickets for one event; shared between the event page and checkout. */
export const useCart = () => useState<{ slug: string | null; lines: CartLine[] }>('cart', () => ({ slug: null, lines: [] }))

export const useOrders = () => useState<import('~/types').Order[]>('orders', () => [])
