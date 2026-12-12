import type { ApiClosedAccount, ApiClosure, ApiMembership, ApiSession, ApiUploadTicket, ApiWorkspace, ApiUser, AuthResult, OrganizerNotifications, OrganizerProfile, OrganizerProfileInput, TokenPair, VerificationPending } from '~/utils/api'
import { ApiError, NETWORK_ERROR } from '~/utils/api'

const STORE = AUTH_STORE
const PENDING = 'lyk-auth-pending'
export type SignupKind = 'organizer' | 'attendee'

interface AuthState {
  user: ApiUser | null
  /** Their own organizer being worked in (else their default one). undefined = not loaded yet, null = onboarding not done. */
  organizer: OrganizerProfile | null | undefined
  /** Every organizer this person can work in: the ones they own (their default first), then teams they joined. */
  workspaces: ApiWorkspace[]
  /** True once the stored session has been read (client only). */
  ready: boolean
}
/** An email waiting for its 6-digit code. Kept out of the URL; survives a reload of the code screen. */
export interface PendingVerification { email: string; resendAt: number; kind: SignupKind }

interface Stored { tokens: TokenPair; user: ApiUser; organizer: OrganizerProfile | null; workspaces?: ApiWorkspace[]; workspaceId?: string | null }
const read = <T>(store: Storage, key: string): T | null => { try { const v = store.getItem(key); return v ? (JSON.parse(v) as T) : null } catch { return null } }
const write = (store: Storage, key: string, v: unknown) => { try { if (v === null) store.removeItem(key); else store.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }

/** The account closed a moment ago in this tab, for the page that says so. Never stored. */
export const useClosedAccount = () => useState<ApiClosedAccount | null>('closed-account', () => null)

let restoring: Promise<void> | null = null
let wired = false

export function useAuth() {
  const state = useState<AuthState>('auth', () => ({ user: null, organizer: undefined, workspaces: [], ready: false }))
  const pending = useState<PendingVerification | null>('auth-pending', () => null)
  const session = useSessionState()
  const api = useApi()
  const { locale } = useNuxtApp().$i18n

  const signedIn = computed(() => !!state.value.user && !!session.value.tokens)
  const isOrganizer = computed(() => !!state.value.user?.roles.includes('ORGANIZER'))
  /** A Lykpass staff member. Only decides what to show: the API checks the role on every admin call. */
  const isAdmin = computed(() => signedIn.value && !!state.value.user?.roles.includes('ADMIN'))
  const onboarded = computed(() => !!state.value.organizer)
  /** Has somewhere to work: their own organizer profile, or a team they were invited to. */
  const hasWorkspace = computed(() => onboarded.value || state.value.workspaces.length > 0)
  /** The organizer being worked in: the one picked in the switcher, else their default one, else the first team. */
  const activeWorkspace = computed<ApiWorkspace | null>(() => {
    const all = state.value.workspaces
    return all.find((w) => w.organizer_id === session.value.organizerId) ?? all.find((w) => w.is_account_owner) ?? all[0] ?? null
  })
  /** Signing out on purpose: the dashboard must not bounce to the sign-in screen on the way out. */
  const leaving = useState('auth-leaving', () => false)

  const save = () => write(localStorage, STORE, session.value.tokens ? { tokens: session.value.tokens, user: state.value.user, organizer: state.value.organizer ?? null, workspaces: state.value.workspaces, workspaceId: session.value.organizerId } : null)
  const clear = () => { session.value.tokens = null; session.value.organizerId = null; state.value.user = null; state.value.organizer = undefined; state.value.workspaces = []; if (import.meta.client) write(localStorage, STORE, null) }
  const setPending = (p: PendingVerification | null) => { pending.value = p; if (import.meta.client) write(sessionStorage, PENDING, p) }

  if (import.meta.client && !wired) {
    wired = true
    setTokenPersister((tokens: TokenPair | null) => { if (tokens) save(); else clear() })
    onSessionLost(clear)
    // Signing out (or in) in one tab applies to the others straight away. Which organizer a tab works
    // in is not shared: each tab's address decides (/organizer/<id>/...), so two tabs can hold two.
    window.addEventListener('storage', (e) => {
      if (e.key !== STORE) return
      const s = read<Stored>(localStorage, STORE)
      session.value.tokens = s?.tokens ?? null
      state.value.user = s?.user ?? null
      state.value.organizer = s ? s.organizer : undefined
      state.value.workspaces = s?.workspaces ?? []
      if (!s) session.value.organizerId = null
    })
  }

  const loadOrganizer = async () => {
    state.value.organizer = (await api.get<OrganizerProfile | null>('/organizers/me', true)).data
    save()
    return state.value.organizer
  }
  // The default organizer (the oldest one they own) is what the API assumes without a name; any other is named.
  const pick = (id: string | null) => {
    const w = state.value.workspaces.find((x) => x.organizer_id === id)
    const fallback = state.value.workspaces.find((x) => x.is_account_owner)
    session.value.organizerId = w && w !== fallback ? w.organizer_id : null
  }
  /** Never fatal: when the API can't answer we keep the list we had. */
  const loadWorkspaces = async () => {
    try {
      state.value.workspaces = (await api.get<ApiWorkspace[]>('/organizers/workspaces', true)).data ?? []
      pick(session.value.organizerId) // a team they were removed from is no longer a place to work
      save()
    } catch { /* keep what we had */ }
    return state.value.workspaces
  }
  /**
   * Work in another organizer. Every organizer request after this carries its id, and the profile
   * (what settings edits) follows when it is one they own. Pages call this through their address
   * (see auth.global.ts): navigate to /organizer/<id>/... rather than calling it directly.
   */
  const switchWorkspace = (id: string) => {
    pick(id)
    save()
    void loadOrganizer().catch(() => { /* keep the profile we had; the next page load re-reads it */ })
  }
  /** The address names this organizer: work in it, reading its profile only when it changed. */
  const enterWorkspace = (id: string) => {
    if (activeWorkspace.value?.organizer_id === id) return
    switchWorkspace(id)
  }
  /** Open another organizer under this account, then work in it straight away. */
  const createOrganizer = async (input: OrganizerProfileInput) => {
    const res = await api.post<OrganizerProfile>('/organizers', input, true)
    if (state.value.user && !state.value.user.roles.includes('ORGANIZER')) state.value.user = { ...state.value.user, roles: [...state.value.user.roles, 'ORGANIZER'] }
    const listed = await loadWorkspaces()
    if (!listed.some((w) => w.organizer_id === res.data.id)) {
      // The list couldn't be re-read: add the new one so the switch still lands somewhere real.
      state.value.workspaces = [...listed, { organizer_id: res.data.id, organizer_name: res.data.display_name, role: 'OWNER', is_account_owner: true, permissions: [], joined_at: res.data.created_at, country: res.data.country }]
    }
    pick(res.data.id)
    state.value.organizer = res.data
    save()
    return res
  }
  const leaveWorkspace = async (id: string) => {
    const res = await api.del<ApiMembership>(`/organizers/memberships/${id}`)
    state.value.workspaces = state.value.workspaces.filter((w) => w.organizer_id !== id)
    pick(session.value.organizerId)
    save()
    return res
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
        state.value.workspaces = s.workspaces ?? []
        session.value.organizerId = s.workspaceId ?? null
        const recheck = Promise.all([refreshUser(), loadOrganizer(), loadWorkspaces()]).catch(() => { /* offline: keep the stored copy; a dead session is cleared by onSessionLost */ })
        // Without a stored profile we can't tell dashboard from onboarding, so wait for the answer.
        if (!s.organizer) await recheck
      }
      state.value.ready = true
    })()
    return restoring
  }

  /** Store a fresh sign-in and find out whether organizer onboarding is still to do. */
  const adopt = async (result: AuthResult) => {
    // Signing in over a session this browser still held (perhaps someone else's): that one ends.
    const before = session.value.tokens
    if (before) void api.endSession(before)
    session.value.tokens = result.tokens
    state.value.user = result.user
    state.value.organizer = undefined
    state.value.workspaces = []
    session.value.organizerId = null
    leaving.value = false
    state.value.ready = true
    setPending(null)
    save()
    try { await Promise.all([loadOrganizer(), loadWorkspaces()]) } catch (e) { if (!(e instanceof ApiError) || e.code !== NETWORK_ERROR) state.value.organizer = null }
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
    void loadWorkspaces() // a first profile is a new place to work; a rename shows in the switcher
    if (state.value.user && !state.value.user.roles.includes('ORGANIZER')) state.value.user = { ...state.value.user, roles: [...state.value.user.roles, 'ORGANIZER'] }
    save()
    return res
  }

  /* ---- account settings ---- */
  const updateUser = async (patch: { full_name?: string; locale?: string; avatar?: string }) => {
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
  /** Where the account is signed in, a page at a time: this device first, then the last used. */
  const listSessions = async (cursor: string | null, limit: number) => {
    const p = new URLSearchParams({ limit: String(limit) })
    if (cursor) p.set('cursor', cursor)
    const res = await api.get<ApiSession[]>(`/auth/sessions?${p}`, true)
    return { items: res.data, next: res.meta.pagination?.next_cursor ?? null }
  }
  const revokeSession = (id: string) => api.del<null>(`/auth/sessions/${id}`)
  const revokeOtherSessions = () => api.del<null>('/auth/sessions')
  /* ---- closing the account (lykpass-api app/modules/closure) ---- */
  const closedAccount = useClosedAccount()
  const closure = async () => (await api.get<ApiClosure>('/users/me/closure', true)).data
  const sendClosingCode = async () => (await api.post<VerificationPending>('/users/me/closure/code', undefined, true)).data
  /** The API has signed out every device by the time it answers; this one forgets the session too. */
  const closeAccount = async (proof: { password: string } | { code: string }) => {
    closedAccount.value = (await api.post<ApiClosedAccount>('/users/me/closure', proof, true)).data
    leaving.value = true
    clear()
    setTimeout(() => { leaving.value = false }, 2000)
  }
  const saveNotifications = async (patch: Partial<OrganizerNotifications>) => {
    const res = await api.patch<OrganizerProfile>('/organizers/me/notifications', patch)
    state.value.organizer = res.data
    save()
    return res
  }

  /* ---- organizer logo: the file goes straight to storage, the API only checks and keeps it ---- */
  /** The saved profile, and its logo in the switcher too, at once. */
  const adoptOrganizer = (p: OrganizerProfile) => {
    state.value.organizer = p
    state.value.workspaces = state.value.workspaces.map((w) => (w.organizer_id === p.id ? { ...w, logo_url: p.logo_url ?? null } : w))
    save()
  }
  /** Ask for a signed form, send the image to storage (with progress), then make it the logo. */
  const setOrganizerLogo = async (file: Blob, onProgress?: (fraction: number) => void, signal?: AbortSignal) => {
    const ticket = (await api.post<ApiUploadTicket>('/organizers/me/logo/uploads', { content_type: file.type, size_bytes: file.size }, true)).data
    await sendToStorage(ticket, file, { onProgress, signal })
    const res = await api.put<OrganizerProfile>('/organizers/me/logo', { upload_id: ticket.upload_id })
    adoptOrganizer(res.data)
    return res
  }
  const removeOrganizerLogo = async () => {
    const res = await api.del<OrganizerProfile>('/organizers/me/logo')
    adoptOrganizer(res.data)
    return res
  }

  const logout = async () => {
    // Never keep someone waiting, or signed in on this device, because the API is slow or away: what it
    // hasn't confirmed by then is sent again on the next visit (settleSignOuts, see auth.client.ts).
    leaving.value = true
    const tokens = session.value.tokens
    if (tokens) await Promise.race([api.endSession(tokens), new Promise((done) => setTimeout(done, 4000))])
    clear()
    setTimeout(() => { leaving.value = false }, 2000)
  }

  return {
    state, pending, signedIn, isOrganizer, isAdmin, onboarded, hasWorkspace, activeWorkspace, leaving, loadWorkspaces, switchWorkspace, createOrganizer, enterWorkspace, leaveWorkspace, refreshUser,
    restore, register, verifyEmail, resendCode, login, loginWithGoogle, forgotPassword, resetPassword,
    saveOrganizer, loadOrganizer, logout, setPending,
    updateUser, syncLocale, changePassword, listSessions, revokeSession, revokeOtherSessions, saveNotifications, closure, sendClosingCode, closeAccount,
    setOrganizerLogo, removeOrganizerLogo,
  }
}

const ORGANIZER_PATH = /^\/organizer(?![\w-])/
/** Something they were in the middle of: never traded for the organizer side. */
const UNFINISHED = /^\/(join|checkout|orders)(?![\w-])/
/**
 * Where a signed-in person goes from a sign-in screen. The page they were on their way to wins; only someone
 * who has just chosen to organize sets that up first, unless they were buying or answering an invitation.
 * With no page: the organizer side when they asked for it or it is what they use (an organizer who was last
 * among their own tickets goes back there), else their own Home.
 */
export function useLanding() {
  const auth = useAuth()
  const localePath = useLocalePath()
  return (next: string, as?: string) => {
    const organizer = () => localePath(auth.hasWorkspace.value ? '/organizer' : '/organizer/onboarding')
    const to = stripLocale(next)
    if (!auth.hasWorkspace.value && (ORGANIZER_PATH.test(to) || (as === 'organizer' && !UNFINISHED.test(to)))) return organizer()
    if (next) return next
    const organizes = auth.hasWorkspace.value || auth.isOrganizer.value
    return as === 'organizer' || (organizes && lastSide() !== 'customer') ? organizer() : localePath('/account')
  }
}
/** The sign-in screens: where to go afterwards, and what to carry between them. */
export function useAuthRedirect() {
  const route = useRoute()
  const landing = useLanding()
  /** Only same-site paths are honoured, so a crafted ?next= can never send someone to another site. */
  const next = computed(() => safeNext(route.query.next))
  const kind = computed<SignupKind>(() => (route.query.as === 'organizer' || (route.query.as !== 'attendee' && ORGANIZER_PATH.test(stripLocale(next.value))) ? 'organizer' : 'attendee'))
  const query = computed(() => ({ ...(route.query.as ? { as: String(route.query.as) } : {}), ...(next.value ? { next: next.value } : {}) }))
  /** `wantOrganizer`: they chose it on the screen itself (the sign-up form), whatever the address says. */
  const go = (wantOrganizer = false) => navigateTo(landing(next.value, wantOrganizer ? 'organizer' : route.query.as ? String(route.query.as) : undefined), { replace: true })
  return { next, kind, query, go }
}
