import { forecastFor, attendanceFor, confidenceLabel } from '~/composables/useForecast'
import { attendeeRowsFor } from '~/composables/useAttendees'
import type { LykEvent, Order } from '~/types'
import type { GuestEntry } from '~/composables/useOrganizer'

/** `label` is an i18n key; `to` is a raw path, localized when Boris navigates. */
export interface BorisAction { label: string; to: string }
/** `key`, when set, is an i18n key rendered instead of `text` (so the welcome follows a language switch). */
export interface BorisMsg { id: number; role: 'you' | 'boris'; text: string; key?: string; basis?: string; actions?: BorisAction[] }

let seq = 0
export const borisWelcome = (): BorisMsg => ({ id: ++seq, role: 'boris', text: '', key: 'org.boris.welcome' })
export const useBorisChat = () => useState<BorisMsg[]>('boris-chat', () => [borisWelcome()])
export const useBorisOpen = () => useState<boolean>('boris-open', () => false)
export const useBorisPending = () => useState<string>('boris-pending', () => '')
export const useBorisFocus = () => useState<number>('boris-focus', () => 0)
export const nextMsgId = () => ++seq

/*
 * Intents, matched on the lower-cased question. Each pattern covers English plus the obvious French,
 * German and Spanish phrasings (accented and unaccented), so the suggestion chips in every language land.
 */
const reGuest = /guest ?list|\bcomps?\b|complimentary|vip list|plus.?one|liste d.?invit|invité|gäste ?liste|gaeste ?liste|gastliste|freikarte|lista de invitados|invitad|cortesía|cortesia/
const reForecast = /forecast|sell out|sellout|expect|predict|will .* sell|prévision|prevision|prévoi|prevoi|prédi|prédire|affiche[^?]*complet|sera complet|prognose|vorhersag|erwart|wird .*ausverkauft|ausverkauft sein|pronóstic|pronostic|previsi|predic|agotará|agotara|se va a agotar|esper/
const reAttendance = /show.?up|attendance|scanner|staff|door|présence|presence|taux de venue|personnel|à la porte|a la porte|anwesen|erschein|einlass|türsteher|tür\b|asistencia|escáner|escaner|personal|puerta|acudir|acudirá/
const findAlts = "find|who is|who's|look ?up|search for|trouver|trouve|chercher|cherche|qui est|finden|finde|suche nach|such nach|suche|wer ist|buscar a|busca a|buscar|busca|encuentra a|encuentra|quién es|quien es"
const reFind = new RegExp(`(${findAlts})`)
const reFindStrip = new RegExp(`.*(${findAlts})\\s+`)
const reCampaign = /email|e-mail|mail|campaign|campagne|kampagne|campaña|campana|promot|promo|subject|objet|betreff|asunto|marketing|newsletter|correo|boletín|boletin/
const reStream = /stream|lykluk|replay|online|en ligne|en direct|rediffusion|übertragung|uebertragung|directo|en vivo|en línea|en linea|retransmisi|repetición|repeticion/
const reCreate = /create|new event|publish|draft an event|start an event|créer|creer|nouvel événement|nouvel evenement|publier|erstell|neues event|veröffentlich|veroeffentlich|crear|nuevo evento|publicar/
const reGroup = /group|duo|trio|table|gruppe|grupo|mesa|tisch/
const reBest = /best|top|most popular|sells best|meilleur|le mieux|plus vendu|populaire|meistverkauft|beliebt|mejor|más vendid|mas vendid|popular/
const reSoldOut = /sold out|left|remaining|épuisé|epuise|restant|ausverkauft|übrig|uebrig|verbleib|agotad|quedan|restante/
const reRevenue = /revenue|sales|gross|made|earn|money|chiffre|ventes|recette|brut|gagn|argent|umsatz|einnahm|verkäufe|verkaeufe|verdien|geld|ingreso|ventas|ganancia|ganado|dinero|recaud/
const reTickets = /ticket|sold|how many|how are|billet|vendu|combien|comment vont|verkauft|wie viele|wie laufen|entrada|vendid|cuánt|cuant|cómo van|como van/

/** Boris for organizers (L0 answers from your own data; anything that changes something is a link to the page where you do it). */
export function answerOrganizer(text: string, events: LykEvent[], orders: Order[], guests: GuestEntry[]): Omit<BorisMsg, 'id' | 'role'> {
  const t = text.toLowerCase()
  const tiers = events.flatMap((e) => e.tiers.map((x) => ({ e, x, sold: x.capacity - x.remaining })))
  const sold = tiers.reduce((s, a) => s + a.sold, 0)
  const gross = tiers.reduce((s, a) => s + a.sold * a.x.price, 0)
  /** Money is shown in the currency the organizer sells in. */
  const currency = events[0]?.currency
  const group = tiers.filter((a) => a.x.groupSize > 1).reduce((s, a) => s + a.sold, 0)
  const named = events.find((e) => t.includes(e.title.toLowerCase()) || e.title.toLowerCase().split(' ').filter((w) => w.length > 4).some((w) => t.includes(w)))
  const ev = named ?? events[0]
  const n = (k: string, c: number, p: Record<string, unknown> = {}) => trn(k, c, { n: fmtNumber(c), ...p })

  if (reGuest.test(t)) {
    const count = ev ? guests.filter((g) => g.slug === ev.slug).length : 0
    return { text: [tr('org.boris.a.guestList'), ev ? n('org.boris.a.guestListCount', count, { title: ev.title }) : ''].filter(Boolean).join(' '), basis: tr('org.boris.basis.guestList'), actions: [{ label: 'org.boris.act.openGuestList', to: '/organizer/attendees?tab=guestlist' }] }
  }
  if (reForecast.test(t) && ev) {
    const f = forecastFor(ev)
    return f.enough
      ? { text: tr('org.boris.a.forecast', { title: ev.title, sold: fmtNumber(f.sold), capacity: fmtNumber(f.capacity), lo: fmtNumber(f.finalLo), hi: fmtNumber(f.finalHi), mid: fmtNumber(f.finalMid), confidence: confidenceLabel(f.confidence, true) }), basis: tr('org.boris.basis.forecast', { title: ev.title }), actions: [{ label: 'org.boris.act.seeForecast', to: '/organizer' }] }
      : { text: tr('org.boris.a.noForecast', { title: ev.title, reason: f.reason ?? '' }).trim(), basis: tr('org.boris.basis.insufficient') }
  }
  if (reAttendance.test(t) && ev) {
    const f = forecastFor(ev)
    if (!f.enough) return { text: tr('org.boris.a.noAttendance', { title: ev.title }), basis: tr('org.boris.basis.insufficient') }
    const a = attendanceFor(ev, f.finalMid)
    return { text: n('org.boris.a.attendance', a.scanners, { lo: a.lo, hi: a.hi, title: ev.title, people: fmtNumber(a.people) }), basis: tr('org.boris.basis.attendance') }
  }
  if (reFind.test(t)) {
    const q = t.replace(reFindStrip, '').replace(/[?¿!¡.]+$/, '').trim()
    if (q.length > 2) {
      const hits = events.flatMap((e) => attendeeRowsFor(e, orders, guests).map((r) => ({ e, r }))).filter(({ r }) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)).slice(0, 4)
      if (hits.length) return { text: hits.map(({ e, r }) => tr('org.boris.a.findHit', { name: r.name, tier: r.tierName, title: e.title, code: r.code })).join('. ') + '.', basis: tr('org.boris.basis.attendees'), actions: [{ label: 'org.boris.act.openAttendees', to: '/organizer/attendees' }] }
      return { text: tr('org.boris.a.findNone', { q }), basis: tr('org.boris.basis.attendees') }
    }
  }
  if (reCampaign.test(t))
    return { text: ev ? tr('org.boris.a.campaign', { title: ev.title }) : tr('org.boris.a.campaignAny'), actions: [{ label: 'org.boris.act.draftCampaign', to: '/organizer/marketing' }] }
  if (reStream.test(t))
    return { text: tr('org.boris.a.stream'), actions: [{ label: 'org.boris.act.openStream', to: '/organizer/stream' }] }
  if (reCreate.test(t))
    return { text: tr('org.boris.a.create'), actions: [{ label: 'org.boris.act.createEvent', to: '/organizer/new' }] }
  if (reGroup.test(t))
    return { text: tr('org.boris.a.group', { group: fmtNumber(group), sold: fmtNumber(sold), pct: sold ? Math.round((group / sold) * 100) : 0 }), basis: tr('org.boris.basis.group') }
  if (reBest.test(t)) {
    const b = [...tiers].sort((a, c) => c.sold - a.sold)[0]
    return b ? { text: n('org.boris.a.best', b.sold, { tier: b.x.name, title: b.e.title }), basis: tr('org.boris.basis.best') } : { text: tr('org.boris.a.noSales') }
  }
  if (reSoldOut.test(t)) {
    const so = tiers.filter((a) => a.x.remaining === 0)
    return { text: so.length ? tr('org.boris.a.soldOut', { list: so.map((a) => tr('org.boris.a.soldOutItem', { tier: a.x.name, title: a.e.title })).join(', ') }) : tr('org.boris.a.noneSoldOut'), basis: tr('org.boris.basis.soldOut') }
  }
  if (reRevenue.test(t))
    return { text: n('org.boris.a.revenue', sold, { gross: fmtNaira(gross, currency) }), basis: tr('org.boris.basis.revenue') }
  if (reTickets.test(t))
    return { text: tr('org.boris.a.tickets', { tickets: n('org.count.ticketsSold', sold), events: n('org.count.events', events.length), gross: fmtNaira(gross, currency) }), basis: tr('org.boris.basis.tickets') }
  return { text: tr('org.boris.a.fallback'), basis: tr('org.boris.basis.unknown') }
}
