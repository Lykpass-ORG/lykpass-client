export type FaqTopic = 'tickets' | 'group' | 'refunds' | 'online' | 'payments' | 'privacy'
export interface Faq { topic: FaqTopic; q: string; a: string }

export const faqTopics: { key: FaqTopic; label: string; blurb: string }[] = [
  { key: 'tickets', label: 'Tickets and orders', blurb: 'Find, change or fix a ticket' },
  { key: 'group', label: 'Group tickets', blurb: 'Duo, trio, group of 5, table' },
  { key: 'refunds', label: 'Refunds', blurb: 'Policies and requests' },
  { key: 'online', label: 'Online events', blurb: 'Join live and replays' },
  { key: 'payments', label: 'Payments', blurb: 'Methods and failed payments' },
  { key: 'privacy', label: 'Privacy and AI', blurb: 'Boris, consent and your data' },
]

export const faqs: Faq[] = [
  { topic: 'tickets', q: 'Where do I find my ticket?', a: 'Open My tickets. Every ticket, with its QR code and entry code, is listed there. Each person on an order is also emailed their own ticket at the address entered at checkout.' },
  { topic: 'tickets', q: "I didn't get my ticket email", a: "Check your spam folder first, then check the email address on your order in My tickets. Your ticket is always available there even if the email is late. If an attendee's email was mistyped, use Change holder to correct it, or ask Boris or an agent for help." },
  { topic: 'tickets', q: 'Can I change the name or email on a ticket?', a: 'Yes. In My tickets choose Change holder next to the person, then enter the new holder\'s full name and email. The old ticket stops working straight away and the new holder gets their own ticket by email.' },
  { topic: 'group', q: 'How do group tickets work?', a: 'Duo, Trio, Group of 5, Table and custom tiers admit more than one person on a single ticket purchase. The person booking enters the full name and email of everyone attending. Each person receives their own ticket and entry code.' },
  { topic: 'group', q: 'Do my guests need a Lykpass account?', a: 'No. Guests only need the email address you give at checkout. Their ticket arrives by email and also works for check-in and, for online events, for Join live.' },
  { topic: 'group', q: 'Can one guest swap out later?', a: 'Yes. Use Change holder on that guest only. The rest of the group is not affected. Refund requests apply to the whole order, not to one guest.' },
  { topic: 'refunds', q: 'How do refunds work?', a: 'Every event has its own refund policy, shown on the event page and again at checkout. To ask for a refund, use Request refund in My tickets or ask Boris to prepare it. A person reviews every request. Boris never approves or pays a refund.' },
  { topic: 'refunds', q: 'How long does a refund take?', a: 'Once approved, the money goes back through your payment provider, and how long it then takes depends on your bank or card. We can\'t promise a date, but your order shows its status as it changes.' },
  { topic: 'refunds', q: 'What if an event is cancelled?', a: "The event page and your ticket show Cancelled, access to any stream ends, and the organizer's cancellation and refund policy applies. Check My tickets for the status of your order." },
  { topic: 'online', q: 'How do I join an online event?', a: 'On your ticket, a Join live button opens before the start time set by the organizer. It opens the stream in the Lykluk app, or sends you to Google Play or the App Store first and then back to the event. Where the organizer allows it, you can also watch in your browser. You do not need a Lykluk account to buy a ticket.' },
  { topic: 'online', q: "I can't enter the stream", a: "Check that your ticket is valid (not refunded or transferred) and that the join window is open. Only one active stream per ticket is allowed by default, so close it on other devices. Boris can check your ticket and join status, or you can chat with an agent." },
  { topic: 'online', q: 'Is there a replay?', a: 'Only if the organizer turned it on. If so, ticket holders can watch for the window the organizer set, and the event page says how long.' },
  { topic: 'payments', q: 'Which payment methods can I use?', a: 'Card, bank transfer and USSD, handled by the payment provider. Card and bank details are entered on the provider\'s page. Lykpass never sees or stores them.' },
  { topic: 'payments', q: 'I was charged but have no ticket', a: 'Keep your payment reference and contact us. Boris or an agent can look up your order. Do not pay a second time until it is checked.' },
  { topic: 'privacy', q: 'Does Boris make things up?', a: 'Boris picks, ranks and explains. Prices, dates, availability and ticket or refund status are read from the event and order records, not written by AI. When Boris isn\'t sure, it says so and offers search results or a person.' },
  { topic: 'privacy', q: 'How do I turn off personalization or delete my data?', a: 'Open Privacy and AI data. You can switch personalization off, edit or reset your interests, export your data and delete your AI interaction data. Search and booking work the same either way.' },
]
