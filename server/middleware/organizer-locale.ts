/**
 * Adds the language to an organizer address that has none ("/organizer/payouts/accounts" → "/en/organizer/…").
 *
 * @nuxtjs/i18n does this for every other page, but its server redirect fails (500) on any address that
 * only the catch-all page `organizer/[...rest]` matches: it resolves that route by testing its pattern
 * against the other routes, lands on `/organizer/:org` and cannot fill in `org`. Those are exactly the
 * old, organizer-less addresses (in emails, bookmarks, typed by hand) that the browser-side middleware
 * then sends on to the right organizer, so they are prefixed here before i18n sees them.
 *
 * The language is chosen as i18n would: the remembered one (the NEXT_LOCALE cookie the landing page
 * shares), then the browser's, then English.
 */
const LOCALES = ['en', 'fr', 'de', 'es']

export default defineEventHandler((event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return
  const url = getRequestURL(event)
  if (url.pathname !== '/organizer' && !url.pathname.startsWith('/organizer/')) return
  return sendRedirect(event, `/${pickLocale(event)}${url.pathname}${url.search}`, 302)
})

function pickLocale(event: Parameters<typeof getCookie>[0]): string {
  const remembered = getCookie(event, 'NEXT_LOCALE')
  if (remembered && LOCALES.includes(remembered)) return remembered
  const accepted = (getRequestHeader(event, 'accept-language') ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...rest] = part.trim().split(';')
      const q = Number(rest.find((r) => r.trim().startsWith('q='))?.split('=')[1] ?? 1)
      return { lang: tag.toLowerCase().split('-')[0] ?? '', q: Number.isFinite(q) ? q : 0 }
    })
    .sort((a, b) => b.q - a.q)
    .find((a) => LOCALES.includes(a.lang))
  return accepted?.lang ?? 'en'
}
