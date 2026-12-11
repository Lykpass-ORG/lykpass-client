/**
 * The address in every marketing email's `List-Unsubscribe` header (RFC 8058).
 *
 * A mail app's own "Unsubscribe" button makes its provider `POST` here: it is passed on to the API and
 * answered in plain text, with no page, redirect or cookie. Someone who opens the address instead gets
 * the page with the same choice, because opening a link must never unsubscribe anyone by itself.
 */
const TOKEN = /^[\w-]{20,100}$/

export default defineEventHandler(async (event) => {
  const token = getRouterParam(event, 'token') ?? ''
  setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setHeader(event, 'Cache-Control', 'no-store')
  if (event.method === 'GET' || event.method === 'HEAD') return sendRedirect(event, `/email/unsubscribe?token=${encodeURIComponent(token)}`, 302)
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  if (event.method !== 'POST') { setResponseStatus(event, 405); setHeader(event, 'Allow', 'GET, POST'); return 'Method not allowed.' }
  if (!TOKEN.test(token)) { setResponseStatus(event, 404); return 'Unknown link.' }
  const base = String(useRuntimeConfig(event).public.apiBase).replace(/\/$/, '')
  try {
    const res = await fetch(`${base}/marketing/unsubscribe/one-click/${token}`, { method: 'POST', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000) })
    // An error is passed on as one, so the provider tries again instead of telling the person it worked.
    setResponseStatus(event, res.ok ? 200 : res.status)
    return res.ok ? 'Unsubscribed.' : 'Not unsubscribed. Please try again.'
  } catch {
    setResponseStatus(event, 503)
    return 'Not unsubscribed. Please try again.'
  }
})
