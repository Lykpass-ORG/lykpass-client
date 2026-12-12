import type { ApiEnvelope, TokenPair } from '~/utils/api'
import { ApiError, NETWORK_ERROR } from '~/utils/api'

/**
 * The signed-in session. Kept in useState so every component sees the same values, and mirrored to
 * localStorage by useAuth so a reload (or a new tab) stays signed in.
 */
export interface SessionState {
  tokens: TokenPair | null
  /** The team being worked in, when it isn't the person's own organizer account. Sent as X-Organizer-Id. */
  organizerId: string | null
}
export const useSessionState = () => useState<SessionState>('api-session', () => ({ tokens: null, organizerId: null }))

// One refresh at a time: refresh tokens are single-use, so parallel 401s must share the same call.
let refreshing: Promise<TokenPair | null> | null = null
const sessionLostHandlers = new Set<() => void>()
/** Called when the session can no longer be refreshed (signed out elsewhere, expired). */
export const onSessionLost = (fn: () => void) => { sessionLostHandlers.add(fn) }
/** useAuth mirrors rotated tokens to storage through this. */
let persistTokens: (t: TokenPair | null) => void = () => {}
export const setTokenPersister = (fn: (t: TokenPair | null) => void) => { persistTokens = fn }

/**
 * `auth`: true sends the session (and fails without one); 'optional' sends it when there is one, so the
 * same call works signed in and signed out (buying without an account). `headers`: extra ones, e.g. an order's key.
 */
interface CallOptions { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; auth?: boolean | 'optional'; headers?: Record<string, string>; /** Finish sending even if the page closes. */ keepalive?: boolean }

/** Where useAuth keeps the session on this device. */
export const AUTH_STORE = 'lyk-auth'
/** Refresh tokens of sign-outs the API hasn't confirmed yet (offline, API down): sent again until it has. */
const SIGN_OUTS = 'lyk-signouts'
/** This browser's own random id. The API keeps one session per browser: signing in again here replaces the last one. */
const DEVICE = 'lyk-device'
const SIGN_INS = ['/auth/login', '/auth/google', '/auth/verify-email', '/auth/password/reset']
const deviceId = (): string | null => {
  try {
    const id = localStorage.getItem(DEVICE) ?? crypto.randomUUID()
    localStorage.setItem(DEVICE, id)
    return id
  } catch { return null /* private mode */ }
}
const readStored = <T>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null } catch { return null } }
const pendingSignOuts = () => readStored<string[]>(SIGN_OUTS) ?? []
const keepSignOuts = (tokens: string[]) => { try { if (tokens.length) localStorage.setItem(SIGN_OUTS, JSON.stringify(tokens)); else localStorage.removeItem(SIGN_OUTS) } catch { /* private mode */ } }

const expiring = (t: TokenPair) => new Date(t.access_token_expires_at).getTime() - Date.now() < 20_000
/** The API itself said no. Anything else (offline, a 5xx, a gateway's error page, too many requests) says nothing about the session. */
const refused = (e: unknown) => e instanceof ApiError && e.code !== 'HTTP_ERROR' && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429
/** One tab at a time: refresh tokens are single-use, and two tabs using the same one looks like theft to the API. */
const inTurn = <T>(fn: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request('lyk-refresh', fn) as Promise<T> : fn())

export function useApi() {
  const base = String(useRuntimeConfig().public.apiBase).replace(/\/$/, '')
  const session = useSessionState()
  const nuxt = useNuxtApp()
  const lang = () => String(unref(nuxt.$i18n?.locale) ?? 'en')
  // `?lang=` outranks the account's saved language on the API, so its messages (toasts, errors) and the
  // pages it sends people to (Didit, Stripe's way back) follow the language of the page, not the profile.
  const withLang = (path: string) => (/[?&]lang=/.test(path) ? path : `${path}${path.includes('?') ? '&' : '?'}lang=${encodeURIComponent(lang())}`)

  const raw = async <T>(path: string, opts: CallOptions, token?: string): Promise<ApiEnvelope<T>> => {
    let res: Response
    const device = import.meta.client && (token || SIGN_INS.includes(path)) ? deviceId() : null
    try {
      res = await fetch(`${base}${withLang(path)}`, {
        method: opts.method ?? 'GET',
        headers: {
          Accept: 'application/json',
          'Accept-Language': lang(),
          ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(token && session.value.organizerId ? { 'X-Organizer-Id': session.value.organizerId } : {}),
          ...(device ? { 'X-Device-Id': device } : {}),
          ...opts.headers,
        },
        keepalive: opts.keepalive,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      })
    } catch {
      throw new ApiError(NETWORK_ERROR, '', 0)
    }
    let json: ApiEnvelope<T> | null = null
    try { json = (await res.json()) as ApiEnvelope<T> } catch { /* not JSON: a proxy or gateway error page */ }
    if (!json || typeof json.code !== 'string') throw new ApiError(res.ok ? 'BAD_RESPONSE' : 'HTTP_ERROR', '', res.status)
    if (!res.ok || json.status === 'error') {
      const fields = Object.fromEntries((json.errors ?? []).map((e) => [e.field, e.message]))
      throw new ApiError(json.code, json.message, res.status, fields, json.data)
    }
    return json
  }

  /** A new pair in place of `spent`, or null when the session is over. */
  const refresh = (spent: TokenPair): Promise<TokenPair | null> => {
    refreshing ??= inTurn(async () => {
      let current = session.value.tokens
      if (!current) return null
      // While we waited our turn, another tab may have renewed it: use that pair, the old one is spent.
      const stored = readStored<{ tokens?: TokenPair }>(AUTH_STORE)?.tokens
      if (stored && stored.access_token_expires_at > current.access_token_expires_at) session.value.tokens = current = stored
      if (current.access_token !== spent.access_token && !expiring(current)) return current
      try {
        const next = (await raw<TokenPair>('/auth/refresh', { method: 'POST', body: { refresh_token: current.refresh_token } })).data
        if (!session.value.tokens) return null // signed out meanwhile
        session.value.tokens = next
        persistTokens(next)
        return next
      } catch (e) {
        // Forgetting the session over a blip would leave it open on the API with nobody holding it:
        // keep the tokens and let the caller see the failure.
        if (!refused(e)) throw e
        session.value.tokens = null
        persistTokens(null)
        sessionLostHandlers.forEach((fn) => fn())
        return null
      }
    }).finally(() => { refreshing = null })
    return refreshing
  }

  /** Tell the API about every sign-out it hasn't confirmed. One that can't get through now is kept for later. */
  const settleSignOuts = async () => {
    for (const token of pendingSignOuts()) {
      try { await raw('/auth/logout', { method: 'POST', body: { refresh_token: token }, keepalive: true }) } catch (e) { if (!refused(e)) continue }
      keepSignOuts(pendingSignOuts().filter((t) => t !== token))
    }
  }
  /** Sign a session out on the API. Written down first, so it happens even if this page closes or we are offline. */
  const endSession = (tokens: TokenPair) => {
    keepSignOuts([...new Set([...pendingSignOuts(), tokens.refresh_token])])
    return settleSignOuts()
  }

  /** Call the API. Signed-in calls refresh an expired access token once and retry, invisibly. */
  const call = async <T>(path: string, opts: CallOptions = {}): Promise<ApiEnvelope<T>> => {
    if (!opts.auth) return raw<T>(path, opts)
    let tokens = session.value.tokens
    if (!tokens && opts.auth === 'optional') return raw<T>(path, opts)
    if (!tokens) throw new ApiError('UNAUTHENTICATED', '', 401)
    // Refresh a little early so a request never leaves with a token about to expire in flight.
    if (expiring(tokens)) tokens = (await refresh(tokens)) ?? tokens
    try {
      return await raw<T>(path, opts, tokens.access_token)
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401 || !['INVALID_TOKEN', 'UNAUTHENTICATED'].includes(e.code)) throw e
      const next = await refresh(tokens)
      if (!next) throw e
      return raw<T>(path, opts, next.access_token)
    }
  }

  return {
    call, endSession, settleSignOuts,
    get: <T>(path: string, auth: CallOptions['auth'] = false, headers?: Record<string, string>) => call<T>(path, { auth, headers }),
    post: <T>(path: string, body?: unknown, auth: CallOptions['auth'] = false, headers?: Record<string, string>) => call<T>(path, { method: 'POST', body, auth, headers }),
    put: <T>(path: string, body?: unknown, auth = true) => call<T>(path, { method: 'PUT', body, auth }),
    patch: <T>(path: string, body?: unknown, auth: CallOptions['auth'] = true, headers?: Record<string, string>) => call<T>(path, { method: 'PATCH', body, auth, headers }),
    del: <T>(path: string, auth = true) => call<T>(path, { method: 'DELETE', auth }),
  }
}
