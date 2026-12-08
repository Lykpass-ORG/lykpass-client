export type FaqTopic = 'tickets' | 'group' | 'refunds' | 'online' | 'payments' | 'privacy'
export interface Faq { id: string; topic: FaqTopic; q: string; a: string }

/* Copy lives in i18n (faq.*). These lists only hold the order and the keys. */
const topicKeys: FaqTopic[] = ['tickets', 'group', 'refunds', 'online', 'payments', 'privacy']
const items: [FaqTopic, string][] = [
  ['tickets', 'findTicket'], ['tickets', 'noEmail'], ['tickets', 'changeName'],
  ['group', 'howGroup'], ['group', 'guestAccount'], ['group', 'guestSwap'],
  ['refunds', 'howRefund'], ['refunds', 'refundTime'], ['refunds', 'cancelled'],
  ['online', 'join'], ['online', 'cantEnter'], ['online', 'replay'],
  ['payments', 'methods'], ['payments', 'chargedNoTicket'],
  ['privacy', 'madeUp'], ['privacy', 'turnOff'],
]

/** FAQ topics in the active language. Call at render (or inside a computed) so it follows language switches. */
export const faqTopics = (): { key: FaqTopic; label: string; blurb: string }[] =>
  topicKeys.map((key) => ({ key, label: tr(`faq.topics.${key}.label`), blurb: tr(`faq.topics.${key}.blurb`) }))

/** FAQ entries in the active language. */
export const faqs = (): Faq[] => items.map(([topic, id]) => ({ id, topic, q: tr(`faq.items.${id}.q`), a: tr(`faq.items.${id}.a`) }))
