import type { H3Event } from 'h3'

const TOKEN = /^[\w-]{20,100}$/

/**
 * Answers the address in an email's `List-Unsubscribe` header (RFC 8058).
 *
 * A mail app's own "Unsubscribe" button makes its provider `POST` here: it is passed on to the API
 * (`apiPath` + token) and answered in plain text, with no page, redirect or cookie. Someone who opens the
 * address instead gets `page` with the same choice, because opening a link must never unsubscribe anyone
 * by itself.
 */
export const oneClick = async (event: H3Event, page: string, apiPath: string) => {
  const token = getRouterParam(event, 'token') ?? ''
  setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setHeader(event, 'Cache-Control', 'no-store')
  if (event.method === 'GET' || event.method === 'HEAD') return sendRedirect(event, `${page}?token=${encodeURIComponent(token)}`, 302)
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  if (event.method !== 'POST') { setResponseStatus(event, 405); setHeader(event, 'Allow', 'GET, POST'); return 'Method not allowed.' }
  if (!TOKEN.test(token)) { setResponseStatus(event, 404); return 'Unknown link.' }
  const base = String(useRuntimeConfig(event).public.apiBase).replace(/\/$/, '')
  try {
    const res = await fetch(`${base}${apiPath}/${token}`, { method: 'POST', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000) })
    // An error is passed on as one, so the provider tries again instead of telling the person it worked.
    setResponseStatus(event, res.ok ? 200 : res.status)
    return res.ok ? 'Unsubscribed.' : 'Not unsubscribed. Please try again.'
  } catch {
    setResponseStatus(event, 503)
    return 'Not unsubscribed. Please try again.'
  }
}
