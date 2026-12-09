import type { ApiMembership, ApiSession, ApiUser, AuthResult, OrganizerNotifications, OrganizerProfile, OrganizerProfileInput, TokenPair, VerificationPending } from '~/utils/api'
import { ApiError, NETWORK_ERROR } from '~/utils/api'

const STORE = 'lyk-auth'
const PENDING = 'lyk-auth-pending'
export type SignupKind = 'organizer' | 'attendee'

interface AuthState {
  user: ApiUser | null
  /** undefined = not loaded yet, null = onboarding not done. */
  organizer: OrganizerProfile | null | undefined
  /** Other organizers' teams this person has joined. */
  memberships: ApiMembership[]
  /** True once the stored session has been read (client only). */
  ready: boolean
}
/** An email waiting for its 6-digit code. Kept out of the URL; survives a reload of the code screen. */
export interface PendingVerification { email: string; resendAt: number; kind: SignupKind }

interface Stored { tokens: TokenPair; user: ApiUser; organizer: OrganizerProfile | null; memberships?: ApiMembership[] }
const read = <T>(store: Storage, key: string): T | null => { try { const v = store.getItem(key); return v ? (JSON.parse(v) as T) : null } catch { return null } }
const write = (store: Storage, key: string, v: unknown) => { try { if (v === null) store.removeItem(key); else store.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }

let restoring: Promise<void> | null = null
let wired = false

export function useAuth() {
  const state = useState<AuthState>('auth', () => ({ user: null, organizer: undefined, memberships: [], ready: false }))
  const pending = useState<PendingVerification | null>('auth-pending', () => null)
  const session = useSessionState()
  const api = useApi()
  const { locale } = useNuxtApp().$i18n

  const signedIn = computed(() => !!state.value.user && !!session.value.tokens)
  const isOrganizer = computed(() => !!state.value.user?.roles.includes('ORGANIZER'))
  const onboarded = computed(() => !!state.value.organizer)
  /** Has somewhere to work: their own organizer profile, or a team they were invited to. */
  const hasWorkspace = computed(() => onboarded.value || state.value.memberships.length > 0)

  const save = () => write(localStorage, STORE, session.value.tokens ? { tokens: session.value.tokens, user: state.value.user, organizer: state.value.organizer ?? null, memberships: state.value.memberships } : null)
  const clear = () => { session.value.tokens = null; state.value.user = null; state.value.organizer = undefined; state.value.memberships = []; if (import.meta.client) write(localStorage, STORE, null) }
  const setPending = (p: PendingVerification | null) => { pending.value = p; if (import.meta.client) write(sessionStorage, PENDING, p) }

  if (import.meta.client && !wired) {
    wired = true
    setTokenPersister((tokens: TokenPair | null) => { if (tokens) save(); else clear() })
    onSessionLost(clear)
    // Signing out (or in) in one tab applies to the others straight away.
    window.addEventListener('storage', (e) => {
      if (e.key !== STORE) return
      const s = read<Stored>(localStorage, STORE)
      session.value.tokens = s?.tokens ?? null
      state.value.user = s?.user ?? null
      state.value.organizer = s ? s.organizer : undefined
      state.value.memberships = s?.memberships ?? []
    })
  }

  const loadOrganizer = async () => {
    state.value.organizer = (await api.get<OrganizerProfile | null>('/organizers/me', true)).data
    save()
    return state.value.organizer
  }
  /** Never fatal: someone with no team (or an API that can't answer) simply has no memberships. */
  const loadMemberships = async () => {
    try { state.value.memberships = (await api.get<ApiMembership[]>('/organizers/memberships', true)).data ?? []; save() } catch { /* keep what we had */ }
    return state.value.memberships
  }
  const refreshUser = async () => {
    state.value.user = (await api.get<ApiUser>('/users/me', true)).data
    save()
  }

  /**
   * Read the stored session once per page load. The stored copy is used immediately (no spinner on
   * every navigation) and re-checked against the API in the background.
   */
  const restore = (): Promise<void> => {
    if (import.meta.server) return Promise.resolve()
    restoring ??= (async () => {
      pending.value = read<PendingVerification>(sessionStorage, PENDING)
      const s = read<Stored>(localStorage, STORE)
      if (s?.tokens && s.user) {
        session.value.tokens = s.tokens
        state.value.user = s.user
        state.value.organizer = s.organizer ?? undefined
        state.value.memberships = s.memberships ?? []
        const recheck = Promise.all([refreshUser(), loadOrganizer(), loadMemberships()]).catch(() => { /* offline: keep the stored copy; a dead session is cleared by onSessionLost */ })
        // Without a stored profile we can't tell dashboard from onboarding, so wait for the answer.
        if (!s.organizer) await recheck
      }
      state.value.ready = true
    })()
    return restoring
  }

  /** Store a fresh sign-in and find out whether organizer onboarding is still to do. */
  const adopt = async (result: AuthResult) => {
    session.value.tokens = result.tokens
    state.value.user = result.user
    state.value.organizer = undefined
    state.value.memberships = []
    state.value.ready = true
    setPending(null)
    save()
    try { await Promise.all([loadOrganizer(), loadMemberships()]) } catch (e) { if (!(e instanceof ApiError) || e.code !== NETWORK_ERROR) state.value.organizer = null }
    return result
  }
  const awaitCode = (p: VerificationPending, kind: SignupKind) => setPending({ email: p.email, resendAt: Date.now() + p.resend_available_in * 1000, kind })

  const register = async (input: { email: string; password: string; full_name: string }, kind: SignupKind) => {
    const { data } = await api.post<VerificationPending>('/auth/register', { ...input, role: kind === 'organizer' ? 'ORGANIZER' : 'CUSTOMER', locale: locale.value })
    awaitCode(data, kind)
  }
  const verifyEmail = async (code: string) => adopt((await api.post<AuthResult>('/auth/verify-email', { email: pending.value?.email, code })).data)
  const resendCode = async () => {
    if (!pending.value) return
    const { data } = await api.post<VerificationPending>('/auth/verify-email/resend', { email: pending.value.email })
    awaitCode(data, pending.value.kind)
  }
  const login = async (email: string, password: string, kind: SignupKind = 'attendee') => {
    try {
      return await adopt((await api.post<AuthResult>('/auth/login', { email, password })).data)
    } catch (e) {
      // The account exists but its email was never confirmed: the API has just sent a new code.
      if (e instanceof ApiError && e.code === 'EMAIL_NOT_VERIFIED') awaitCode((e.data as VerificationPending | null) ?? { email, code_expires_in: null, resend_available_in: 60 }, kind)
      throw e
    }
  }
  const loginWithGoogle = async (idToken: string, kind: SignupKind) =>
    adopt((await api.post<AuthResult>('/auth/google', { id_token: idToken, role: kind === 'organizer' ? 'ORGANIZER' : 'CUSTOMER', locale: locale.value })).data)
  const forgotPassword = (email: string) => api.post<null>('/auth/password/forgot', { email })
  const resetPassword = async (email: string, code: string, newPassword: string) =>
    adopt((await api.post<AuthResult>('/auth/password/reset', { email, code, new_password: newPassword })).data)

  const saveOrganizer = async (input: OrganizerProfileInput) => {
    const res = await api.put<OrganizerProfile>('/organizers/me', input)
    state.value.organizer = res.data
    if (state.value.user && !state.value.user.roles.includes('ORGANIZER')) state.value.user = { ...state.value.user, roles: [...state.value.user.roles, 'ORGANIZER'] }
    save()
    return res
  }

  /* ---- account settings ---- */
  const updateUser = async (patch: { full_name?: string; locale?: string }) => {
    const res = await api.patch<ApiUser>('/users/me', patch)
    state.value.user = res.data
    save()
    return res
  }
  /**
   * The language someone is using is the language their account should speak: the API answers a signed-in
   * user in their saved language, so keep it in step with the one on screen.
   */
  const syncLocale = async () => {
    const user = state.value.user
    if (!user || !session.value.tokens || user.locale === locale.value) return
    try { await updateUser({ locale: locale.value }) } catch { /* not worth interrupting anyone; retried on the next change */ }
  }
  /** Google-only accounts have no current password and set their first one here. */
  const changePassword = async (current: string, next: string) => {
    const res = await api.post<null>('/auth/password/change', { current_password: current || null, new_password: next }, true)
    if (state.value.user && !state.value.user.has_password) { state.value.user = { ...state.value.user, has_password: true }; save() }
    return res
  }
  const listSessions = async () => (await api.get<ApiSession[]>('/auth/sessions', true)).data
  const revokeSession = (id: string) => api.del<null>(`/auth/sessions/${id}`)
  const revokeOtherSessions = () => api.del<null>('/auth/sessions')
  const saveNotifications = async (patch: Partial<OrganizerNotifications>) => {
    const res = await api.patch<OrganizerProfile>('/organizers/me/notifications', patch)
    state.value.organizer = res.data
    save()
    return res
  }

  const logout = async () => {
    // Tell the API, but never keep someone signed in on this device because the call failed.
    try { if (session.value.tokens) await api.post('/auth/logout', undefined, true) } catch { /* signed out locally regardless */ }
    clear()
  }

  return {
    state, pending, signedIn, isOrganizer, onboarded, hasWorkspace, loadMemberships,
    restore, register, verifyEmail, resendCode, login, loginWithGoogle, forgotPassword, resetPassword,
    saveOrganizer, loadOrganizer, logout, setPending,
    updateUser, syncLocale, changePassword, listSessions, revokeSession, revokeOtherSessions, saveNotifications,
  }
}

/** Where a signed-in person belongs: organizers go to their dashboard (or onboarding), attendees home. */
export function useAuthRedirect() {
  const auth = useAuth()
  const route = useRoute()
  const localePath = useLocalePath()
  /** Only same-site paths are honoured, so a crafted ?next= can never send someone to another site. */
  const next = computed(() => safeNext(route.query.next))
  const kind = computed<SignupKind>(() => (route.query.as === 'organizer' || (route.query.as !== 'attendee' && stripLocale(next.value).startsWith('/organizer')) ? 'organizer' : 'attendee'))
  const query = computed(() => ({ ...(route.query.as ? { as: String(route.query.as) } : {}), ...(next.value ? { next: next.value } : {}) }))
  const go = (wantOrganizer = kind.value === 'organizer') => {
    // Accepting a team invitation comes first: that page is why they signed in.
    if (stripLocale(next.value).startsWith('/join')) return navigateTo(next.value, { replace: true })
    if (wantOrganizer || auth.isOrganizer.value) {
      if (!auth.hasWorkspace.value) return navigateTo(localePath('/organizer/onboarding'), { replace: true })
      return navigateTo(next.value || localePath('/organizer'), { replace: true })
    }
    return navigateTo(next.value || localePath('/'), { replace: true })
  }
  return { next, kind, query, go }
}
