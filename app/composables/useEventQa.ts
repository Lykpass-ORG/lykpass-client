import type { LykEvent } from '~/types'

/**
 * Prototype of the grounded event Q&A (L0, autonomous). Answers are assembled only from this event's
 * own record, so a price, date or policy is never invented. Unknown questions are handed back honestly.
 * Questions are matched in English, French, German and Spanish (lower-cased, accents stripped).
 */
const groupRe = /group|guests?|names?|friends|bring|\b(?:groupes?|invites?|noms|amis|amener|gruppen?|gaste|namen|freunde|mitbringen|grupos?|invitados|nombres|amigos|llevar)\b/
const refundRe = /refund|cancel|money back|rembours|annul|erstatt|storn|zuruckgeben|reembols|devolucion|devolver/
const priceRe = /price|cost|how much|ticket|tier|cheap|vip|pay|\b(?:prix|coute|combien|billets?|tarifs?|payer|preis|preise|kostet|kosten|wie viel|bezahlen|precios?|cuesta|cuanto|entradas?|pagar|tarifas?)\b/
const parkingRe = /parking|park|car|stationnement|garer|voiture|aparca|estaciona|coche/
const ageRe = /age|kid|child|id\b|18|family|minor|\b(?:enfants?|famille|mineurs?|alter|kinder|kindern|familie|edad|ninos?|familia|menores?)\b/
const whereRe = /where|address|location|venue|directions|\bou (?:est|se|a lieu)\b|adresse|emplacement|itineraire|\bwo\b|anfahrt|\bdonde\b|direccion|ubicacion|como llegar/
const whenRe = /when|time|start|date|doors|end|long|\b(?:quand|heure|commence|debut|portes|fin|duree|wann|uhrzeit|beginn|einlass|dauer|cuando|hora|empieza|comienza|puertas|termina|dura)\b/
const streamRe = /stream|online|live|join|watch|replay|virtual|\b(?:en ligne|direct|rejoindre|regarder|rediffusion|virtuel|teilnehmen|ansehen|anschauen|aufzeichnung|en linea|directo|en vivo|unirme|unirse|ver|repeticion|grabacion)\b/

export function answerEventQuestion(e: LykEvent, question: string): { text: string; source: string; known: boolean } {
  const q = question.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const open = e.tiers.filter((t) => t.remaining > 0)
  if (groupRe.test(q)) return { text: tr('event.qa.answer.group'), source: tr('event.qa.source.group'), known: true }
  if (refundRe.test(q)) return { text: e.refundPolicy, source: tr('event.qa.source.refund'), known: true }
  if (priceRe.test(q)) {
    if (!open.length) return { text: tr('event.qa.answer.soldOut'), source: tr('event.qa.source.availability'), known: true }
    const line = (t: LykEvent['tiers'][number]) => tr('event.qa.answer.tierLine', {
      name: t.name,
      admits: t.groupSize > 1 ? ` ${tr('event.qa.answer.admits', { n: t.groupSize })}` : '',
      price: naira(t.price, e.currency),
      each: t.groupSize > 1 && t.price ? ` ${tr('event.qa.answer.each', { price: naira(Math.round(t.price / t.groupSize), e.currency) })}` : '',
      left: trn('event.qa.answer.left', t.remaining),
    })
    return { text: open.map(line).join('. ') + '.', source: tr('event.qa.source.tiers'), known: true }
  }
  if (parkingRe.test(q)) return { text: tr(e.parking ? 'event.qa.answer.parkingYes' : 'event.qa.answer.parkingNo', { venue: e.venue }), source: tr('event.qa.source.venue'), known: true }
  if (ageRe.test(q)) return { text: e.ageGuidance, source: tr('event.qa.source.age'), known: true }
  if (whereRe.test(q)) return { text: `${e.venue}, ${e.address}, ${e.city}.`, source: tr('event.qa.source.venue'), known: true }
  if (whenRe.test(q)) return { text: tr('event.qa.answer.when', { date: fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }), start: fmtTime(e.startsAt), end: fmtTime(e.endsAt) }), source: tr('event.qa.source.schedule'), known: true }
  if (streamRe.test(q)) {
    if (!e.stream) return { text: tr('event.qa.answer.noStream'), source: tr('event.qa.source.format'), known: true }
    const replay = e.stream.replayDays ? ` ${trn('event.qa.answer.replay', e.stream.replayDays)}` : ''
    return { text: trn('event.qa.answer.join', e.stream.joinOpensMinutesBefore) + replay, source: tr('event.qa.source.stream'), known: true }
  }
  return { text: tr('event.qa.answer.unknown'), source: tr('event.qa.source.unknown'), known: false }
}
