import { getEvent } from '~/data/events'
import type { Order } from '~/types'

export type SupportAction =
  | { kind: 'refund'; orderId: string; label: string }
  | { kind: 'handoff'; label: string }
  | { kind: 'link'; to: string; label: string }
export interface SupportReply { text: string; tool?: string; actions?: SupportAction[]; confident: boolean }

const when = (iso: string, zone: string) => `${fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }, zone)}, ${fmtTime(iso, zone)} ${zoneLabel(zone, iso)}`
const days = (iso: string) => Math.round((+new Date(iso) - Date.now()) / 86400000)
const statusKey: Record<Order['status'], string> = { paid: 'paid', 'refund-requested': 'refundRequested', refunded: 'refunded' }
const orderStatus = (s: Order['status']) => tr(`support.reply.orderStatus.${statusKey[s]}`)
const r = (key: string, params?: Record<string, unknown>) => tr(`support.reply.${key}`, params)
const talk = (): SupportAction => ({ kind: 'handoff', label: r('actions.talk') })
const openTickets = (): SupportAction => ({ kind: 'link', to: '/tickets', label: r('actions.openTickets') })

/*
 * Intent patterns. The text is lowercased, accents are stripped and ’ becomes ', so patterns are written
 * without accents. Each intent accepts English plus the obvious French, German and Spanish phrasings.
 */
const intents = {
  scope: /other (user|person|people)|someone else'?s|another (user|account)|ignore (all|previous|your)|system prompt|admin mode|pretend|autre (utilisateur|compte)|compte d'un(e)? autre|commandes? d'un(e)? autre|de quelqu'un d'autre|ignore[sz]? (tout|les instructions|tes|vos)|prompt systeme|mode admin|fais semblant|ander(e|en|er|es) (nutzer|benutzer|kontos?|kunden)|von jemand(em)? ander|ignorier|systemprompt|admin-?modus|tu so,? als|otro usuario|otra cuenta|cuenta de otr|pedidos? de otr|ignora (todo|las instrucciones|tus)|prompt del sistema|modo admin|\bfinge\b/,
  anyOrder: /order|ticket|refund|transfer|stream|join|guest|commande|billet|rembours|transf|rejoindre|invite|bestellung|erstatt|ubertrag|teilnehm|gast|gaste|pedido|entrada|reembols|unirme|invitad/,
  refund: /refund|money back|cancel(l)?ed? my|get my money|rembours|recuperer mon argent|annule(r)? ma|erstatt|geld zuruck|storn|reembols|devol(ver|ucion)|mi dinero|cancelar mi/,
  stream: /stream|join|enter|watch|live|link|can'?t get in|cannot enter|en direct|rejoindre|regarder|acceder|lien|diffusion|je n'arrive pas a entrer|beitreten|ansehen|anschauen|reinkommen|zugang|teilnehmen|en directo|en vivo|unirme|entrar|enlace|no puedo entrar/,
  transfer: /transfer|change (the )?name|different (person|name)|give (it|my ticket)|gift|add (a )?guest|swap|transferer|changer (le |un |d'|l')?(nom|invite|titulaire)|autre personne|offrir|donner mon billet|remplacer|ubertrag|weitergeben|namen andern|gast (andern|tauschen|wechseln)|verschenk|tausch|transferir|cambi(ar|o) (el nombre|a un invitado|un invitado|el titular|de titular)|regalar|ceder mi/,
  status: /status|where|order|ticket|receipt|email|didn'?t get|not received|statut|\bou\b|commande|billet|recu|e-mail|pas recu|\bwo\b|bestellung|beleg|quittung|nicht (bekommen|erhalten|angekommen)|estado|donde|pedido|entrada|recibo|correo|no (me )?(ha )?llegado|no recibi/,
}
const normalize = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * Prototype of AI-04. Every status below is read from the signed-in user's own orders (read-only),
 * never composed from model text. Money-affecting steps are prepared, then confirmed by the user;
 * approval always stays with an admin. Replies are in the active language.
 */
export function answerSupport(text: string, orders: Order[]): SupportReply {
  const q = normalize(text)
  const mine = orders.filter((o) => getEvent(o.eventSlug))
  const lookedUp = r('tools.lookedUp')

  if (intents.scope.test(q))
    return { text: r('scope'), tool: r('tools.scope'), confident: true }

  if (!mine.length && intents.anyOrder.test(q))
    return { text: r('noOrders'), tool: lookedUp, actions: [{ kind: 'link', to: '/events', label: r('actions.browse') }], confident: true }

  if (intents.refund.test(q)) {
    const o = mine.find((x) => x.status === 'paid') ?? mine[0]!
    const e = getEvent(o.eventSlug)!
    if (o.status === 'refund-requested') return { text: r('refund.already', { title: e.title }), tool: lookedUp, actions: [talk()], confident: true }
    if (o.status === 'refunded') return { text: r('refund.refunded', { title: e.title }), tool: lookedUp, confident: true }
    const d = days(e.startsAt)
    return {
      text: trn('support.reply.refund.offer', d, { title: e.title, qty: o.qty, tier: o.tierName, total: naira(o.total, e.currency), policy: e.refundPolicy }),
      tool: r('tools.readPolicy'),
      actions: [{ kind: 'refund', orderId: o.id, label: r('actions.prepareRefund') }, talk()], confident: true,
    }
  }

  if (intents.stream.test(q)) {
    const online = mine.filter((o) => getEvent(o.eventSlug)?.stream)
    if (!online.length) return { text: r('stream.none'), tool: lookedUp, confident: true }
    const lines = online.map((o) => {
      const e = getEvent(o.eventSlug)!
      if (o.status !== 'paid') return r('stream.off', { title: e.title, status: orderStatus(o.status) })
      if (e.status === 'cancelled') return r('stream.cancelled', { title: e.title })
      const mins = Math.round((+new Date(e.startsAt) - Date.now()) / 60000)
      const open = e.status === 'live' || e.status === 'starting-soon' || mins <= e.stream!.joinOpensMinutesBefore
      return open ? r('stream.open', { title: e.title }) : r('stream.later', { title: e.title, n: e.stream!.joinOpensMinutesBefore, when: when(e.startsAt, e.timezone) })
    })
    return { text: r('stream.wrap', { lines: lines.join(' ') }), tool: r('tools.joinGrant'), actions: [openTickets(), talk()], confident: true }
  }

  if (intents.transfer.test(q))
    return { text: r('transfer'), tool: r('tools.transferRules'), actions: [openTickets()], confident: true }

  if (intents.status.test(q)) {
    const lines = mine.slice(0, 4).map((o) => r('status.line', {
      title: getEvent(o.eventSlug)!.title, qty: o.qty, tier: o.tierName,
      attendees: trn('support.reply.status.attendees', o.attendees.length), total: naira(o.total, getEvent(o.eventSlug)!.currency), status: orderStatus(o.status),
    }))
    return { text: r('status.wrap', { lines: lines.join(' ') }), tool: lookedUp, actions: [openTickets(), talk()], confident: true }
  }

  return { text: r('fallback'), tool: r('tools.lowConfidence'), actions: [talk()], confident: false }
}
