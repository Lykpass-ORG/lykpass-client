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
interface CallOptions { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; auth?: boolean | 'optional'; headers?: Record<string, string> }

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
    try {
      res = await fetch(`${base}${withLang(path)}`, {
        method: opts.method ?? 'GET',
        headers: {
          Accept: 'application/json',
          'Accept-Language': lang(),
          ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(token && session.value.organizerId ? { 'X-Organizer-Id': session.value.organizerId } : {}),
          ...opts.headers,
        },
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

  const refresh = (): Promise<TokenPair | null> => {
    refreshing ??= (async () => {
      const current = session.value.tokens
      if (!current) return null
      try {
        const next = (await raw<TokenPair>('/auth/refresh', { method: 'POST', body: { refresh_token: current.refresh_token } })).data
        session.value.tokens = next
        persistTokens(next)
        return next
      } catch (e) {
        // A network blip is not a sign-out: keep the tokens and let the caller see the failure.
        if (e instanceof ApiError && e.code === NETWORK_ERROR) throw e
        session.value.tokens = null
        persistTokens(null)
        sessionLostHandlers.forEach((fn) => fn())
        return null
      }
    })().finally(() => { refreshing = null })
    return refreshing
  }

  /** Call the API. Signed-in calls refresh an expired access token once and retry, invisibly. */
  const call = async <T>(path: string, opts: CallOptions = {}): Promise<ApiEnvelope<T>> => {
    if (!opts.auth) return raw<T>(path, opts)
    let tokens = session.value.tokens
    if (!tokens && opts.auth === 'optional') return raw<T>(path, opts)
    if (!tokens) throw new ApiError('UNAUTHENTICATED', '', 401)
    // Refresh a little early so a request never leaves with a token about to expire in flight.
    if (new Date(tokens.access_token_expires_at).getTime() - Date.now() < 20_000) tokens = (await refresh()) ?? tokens
    try {
      return await raw<T>(path, opts, tokens.access_token)
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401 || !['INVALID_TOKEN', 'UNAUTHENTICATED'].includes(e.code)) throw e
      const next = await refresh()
      if (!next) throw e
      return raw<T>(path, opts, next.access_token)
    }
  }

  return {
    call,
    get: <T>(path: string, auth: CallOptions['auth'] = false, headers?: Record<string, string>) => call<T>(path, { auth, headers }),
    post: <T>(path: string, body?: unknown, auth: CallOptions['auth'] = false, headers?: Record<string, string>) => call<T>(path, { method: 'POST', body, auth, headers }),
    put: <T>(path: string, body?: unknown, auth = true) => call<T>(path, { method: 'PUT', body, auth }),
    patch: <T>(path: string, body?: unknown, auth: CallOptions['auth'] = true, headers?: Record<string, string>) => call<T>(path, { method: 'PATCH', body, auth, headers }),
    del: <T>(path: string, auth = true) => call<T>(path, { method: 'DELETE', auth }),
  }
}
