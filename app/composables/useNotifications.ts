import type { ApiNotification, UnreadCount } from '~/utils/api'

/** A notification, and the organizer it is about (null: about the account, shown in every organizer). */
export type OrgNotification = ApiNotification & { organizer_id?: string | null }
/** What waits in one organizer's own bell (GET /notifications/unread-counts), for the switcher. */
export interface OrganizerUnread { organizer_id: string; count: number; capped: boolean }

/**
 * The signed-in person's notifications, kept live.
 *
 * The list and the unread count come from the API; a WebSocket (lykpass-api: /notifications/ws) then
 * pushes what changes: a new notification, or one read or deleted on another tab or device. The API
 * is the truth and the socket only makes it immediate, so every (re)connection starts by reading the
 * list again and nothing is lost while offline.
 *
 * Each organizer has its own bell: the list, the count and the socket are scoped to the organizer being
 * worked in, so it shows the account's own news (sign-ins, invitations) and that organizer's, never another
 * organizer's. Outside the dashboard the bell is personal: the account's own news and tickets only, however
 * many organizers someone runs. Going from one to the other re-reads them (see `rescope`). `byOrganizer` counts what waits in
 * each organizer's own bell, for the switcher: the socket announces news elsewhere without its content.
 *
 * One socket per tab, shared by every component through useState and the module-level handles below.
 */
interface NotificationsState {
  items: OrgNotification[]
  /** Unread about each organizer (not the account's own), by organizer id. Missing = nothing unread. */
  byOrganizer: Record<string, { count: number; capped: boolean }>
  unread: number
  /** More unread than `unread` says: show "99+". */
  capped: boolean
  /** Where the next page starts; null when everything is loaded. */
  cursor: string | null
  loaded: boolean
  loadingMore: boolean
  /** The socket is open and signed in. */
  live: boolean
}
/** Devices of this person that were signed out a moment ago, as the socket announces them: the device list drops them. */
export const useEndedSessions = () => useState<string[]>('sessions-ended', () => [])
const PAGE = 20
const MAX_UNREAD = 99
const empty = (): NotificationsState => ({ items: [], byOrganizer: {}, unread: 0, capped: false, cursor: null, loaded: false, loadingMore: false, live: false })

/** Close codes the API uses (see socket.py there). */
const REPLACED = 4409 // too many tabs: this one was closed to make room

let socket: WebSocket | null = null
/** Signed in, so a socket should exist. */
let wanted = false
/** Closed as REPLACED: stay quiet until the tab is looked at again, or tabs would evict each other in a loop. */
let parked = false
let connecting = false
let attempt = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined
let steadyTimer: ReturnType<typeof setTimeout> | undefined
let pingTimer: ReturnType<typeof setInterval> | undefined
let pongTimer: ReturnType<typeof setTimeout> | undefined
let wired = false
/** Bumped on every organizer switch, so an answer for the organizer left behind is thrown away. */
let generation = 0

export function useNotifications() {
  const state = useState<NotificationsState>('notifications', empty)
  const api = useApi()
  const auth = useAuth()
  const session = useSessionState()
  const ended = useEndedSessions()
  const toast = useToast()
  const nuxt = useNuxtApp()
  const router = useRouter()
  const lang = () => String(unref(nuxt.$i18n?.locale) ?? 'en')
  const base = String(useRuntimeConfig().public.apiBase).replace(/\/$/, '')

  /** The organizer being worked in: its bell is the one shown. None outside the dashboard: the bell is personal there. */
  const scope = () => (/^\/organizer(\/|$)/.test(stripLocale(router.currentRoute.value.path)) ? auth.activeWorkspace.value?.organizer_id ?? null : null)
  const scoped = (sep: '?' | '&') => { const o = scope(); return `${sep}${o ? `organizer=${encodeURIComponent(o)}` : 'personal=true'}` }
  // The language is named in the address: the list must match the page even before the account's saved language catches up.
  const page = (cursor?: string | null) => api.get<ApiNotification[]>(`/notifications?limit=${PAGE}&lang=${lang()}${scoped('&')}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, true)
  const count = async () => {
    const asked = generation
    const { data } = await api.get<UnreadCount>(`/notifications/unread-count${scoped('?')}`, true)
    if (asked !== generation) return // another organizer was opened meanwhile
    state.value.unread = data.count
    state.value.capped = data.capped
  }
  /** Each organizer's own unread, for the switcher. Not tied to the open organizer, so no generation check. */
  const counts = async () => {
    const { data } = await api.get<OrganizerUnread[]>('/notifications/unread-counts', true)
    state.value.byOrganizer = Object.fromEntries(data.map((c) => [c.organizer_id, { count: c.count, capped: c.capped }]))
  }
  let countsTimer: ReturnType<typeof setTimeout> | undefined
  /** Read state changed somewhere (another tab, another device): re-read the switcher's counts, once. */
  const recount = () => { clearTimeout(countsTimer); countsTimer = setTimeout(() => void counts().catch(() => {}), 400) }
  const bump = (organizer: string, by: number) => {
    const c = state.value.byOrganizer[organizer] ?? { count: 0, capped: false }
    const n = c.count + by
    if (n <= 0 && !c.capped) { const { [organizer]: _, ...rest } = state.value.byOrganizer; state.value.byOrganizer = rest; return }
    state.value.byOrganizer = { ...state.value.byOrganizer, [organizer]: { count: Math.max(0, Math.min(MAX_UNREAD, n)), capped: c.capped || n > MAX_UNREAD } }
  }
  /** Read the first page and the unread count again. */
  const sync = async () => {
    const asked = generation
    void counts().catch(() => {})
    const [list] = await Promise.all([page(), count()])
    if (asked !== generation) return
    state.value.items = list.data
    state.value.cursor = list.meta.pagination?.next_cursor ?? null
    state.value.loaded = true
  }
  const loadMore = async () => {
    if (!state.value.cursor || state.value.loadingMore) return
    state.value.loadingMore = true
    const asked = generation
    try {
      const list = await page(state.value.cursor)
      if (asked !== generation) return
      const have = new Set(state.value.items.map((n) => n.id))
      state.value.items = [...state.value.items, ...list.data.filter((n) => !have.has(n.id))]
      state.value.cursor = list.meta.pagination?.next_cursor ?? null
    } finally { state.value.loadingMore = false }
  }

  const setUnread = (n: number) => { state.value.unread = Math.max(0, Math.min(MAX_UNREAD, n)); if (n > MAX_UNREAD) state.value.capped = true; else if (n <= 0) state.value.capped = false }
  const applyRead = (id: string) => {
    const item = state.value.items.find((n) => n.id === id)
    if (item?.is_read) return // this tab did it: already counted
    if (item) { item.is_read = true; item.read_at = new Date().toISOString() }
    setUnread(state.value.unread - 1)
    if (item?.organizer_id) bump(item.organizer_id, -1)
    else if (!item) recount() // not on screen here: ask which organizer it was in
  }
  const applyReadAll = () => {
    const now = new Date().toISOString()
    for (const n of state.value.items) if (!n.is_read) { n.is_read = true; n.read_at = now }
    setUnread(0)
    const open = scope()
    if (open) { const { [open]: _, ...rest } = state.value.byOrganizer; state.value.byOrganizer = rest }
  }

  /**
   * Shown straight away; if the API refuses, the truth is read back. `known` is the notification as
   * another list holds it (the All notifications page reaches past what the bell has loaded).
   */
  const markRead = async (id: string, known?: OrgNotification) => {
    const item = state.value.items.find((n) => n.id === id)
    if (item ? item.is_read : !known || known.is_read) return
    if (item) applyRead(id)
    try {
      await api.post(`/notifications/${id}/read`, undefined, true)
      // Not in the bell: the socket's echo counts it; without a socket, ask.
      if (!item && !state.value.live) { void count().catch(() => {}); recount() }
    } catch { void sync().catch(() => {}) }
  }
  /** One page of the whole list, as the All notifications page reads it (`unread`: only those). */
  const readPage = async (cursor: string | null, opts: { unread?: boolean; limit?: number } = {}) => {
    const res = await api.get<OrgNotification[]>(`/notifications?limit=${opts.limit ?? PAGE}&lang=${lang()}${scoped('&')}${opts.unread ? '&unread=true' : ''}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, true)
    const meta = res.meta.pagination
    return { items: res.data, next: meta?.has_more ? meta.next_cursor : null }
  }
  const markAllRead = async () => {
    if (!state.value.unread && state.value.items.every((n) => n.is_read)) return
    applyReadAll()
    try { await api.post(`/notifications/read-all${scoped('?')}`, undefined, true) } catch { void sync().catch(() => {}) }
  }

  /* ---- the socket ---- */
  const send = (message: unknown) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)) }
  const clearTimers = () => { clearTimeout(retryTimer); clearTimeout(steadyTimer); clearInterval(pingTimer); clearTimeout(pongTimer) }
  /** Let go of the socket without waiting for it to say goodbye (a dead connection never does). */
  const drop = () => {
    clearTimers()
    const ws = socket
    socket = null
    state.value.live = false
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close() } catch { /* already gone */ } }
  }
  // First retry is quick (the usual reason is an access token that just expired); after that, back off with jitter.
  const retry = () => {
    const wait = attempt === 0 ? 300 : Math.min(30_000, 1000 * 2 ** attempt)
    attempt++
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => void connect(), wait + Math.random() * 500)
  }

  const onCreated = (n: OrgNotification, own: boolean) => {
    if (state.value.items.some((x) => x.id === n.id)) return
    state.value.items = [n, ...state.value.items]
    setUnread(state.value.unread + 1)
    if (n.organizer_id) bump(n.organizer_id, 1)
    // What this very session did was already confirmed on screen; everything else is news.
    if (!own) toast.push(n.title, { tone: n.category === 'security' ? 'warn' : 'ok', ms: 7000 })
    // Being added to, moved within or removed from a team changes where this person can work.
    if (n.category === 'team') void auth.loadWorkspaces()
    if (n.type.startsWith('account.role_')) void auth.refreshUser().catch(() => {})
  }
  const onMessage = (m: { type?: string; data?: OrgNotification; id?: string; ids?: string[]; own?: boolean; organizer?: string; personal?: boolean }) => {
    if (m.type === 'ready') {
      state.value.live = true
      steadyTimer = setTimeout(() => { attempt = 0 }, 10_000) // a connection that lasts resets the back-off
      pingTimer = setInterval(() => {
        send({ type: 'ping' })
        clearTimeout(pongTimer)
        pongTimer = setTimeout(() => { drop(); retry() }, 10_000) // silence: the connection is dead
      }, 30_000)
      void sync().catch(() => {}) // catch up on whatever happened while not connected
    } else if (m.type === 'pong') clearTimeout(pongTimer)
    else if (m.type === 'sessions.ended') ended.value = m.ids ?? []
    else if (m.type === 'notification.created' && m.data) onCreated(m.data, !!m.own)
    else if (m.type === 'notification.elsewhere' && m.organizer) bump(m.organizer, 1) // news in another organizer
    else if (m.type === 'notification.read' && m.id) applyRead(m.id)
    // Another bell was cleared: what is this one's own stays unread, so ask for the truth rather than guess.
    else if (m.type === 'notification.read_all') { if ((m.organizer || m.personal) && (m.organizer ?? null) !== scope()) void sync().catch(() => {}); else { applyReadAll(); recount() } }
    else if (m.type === 'notification.deleted' && m.id) {
      state.value.items = state.value.items.filter((n) => n.id !== m.id)
      void count().catch(() => {})
      recount()
    }
  }

  const connect = async () => {
    if (!import.meta.client || !wanted || parked || socket || connecting) return
    connecting = true
    try {
      // A signed-in call first: it renews an access token that has run out, and ends a session that can't be renewed.
      await count()
    } catch {
      connecting = false
      if (wanted && session.value.tokens) retry() // offline or the API is down: try again later
      return
    }
    connecting = false
    const token = session.value.tokens?.access_token
    if (!wanted || !token || socket) return
    const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/notifications/ws`)
    socket = ws
    // The token goes in the first message, never in the address (addresses end up in logs and history).
    ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token, lang: lang(), organizer: scope(), personal: !scope() }))
    ws.onmessage = (e) => { try { onMessage(JSON.parse(String(e.data))) } catch { /* not for us */ } }
    ws.onclose = (e) => {
      if (socket !== ws) return
      socket = null
      clearTimers()
      state.value.live = false
      if (!wanted) return
      if (e.code === REPLACED) { parked = true; return }
      retry()
    }
  }
  const wake = () => { if (!wanted || socket) return; parked = false; attempt = 0; clearTimeout(retryTimer); void connect() }

  /** Signed in: load and go live. */
  const start = () => {
    if (!import.meta.client || wanted) return
    wanted = true
    parked = false
    attempt = 0
    if (!wired) {
      wired = true
      // Back in view or back online: reconnect now rather than at the end of a back-off.
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake() })
      window.addEventListener('online', wake)
    }
    void connect()
  }
  /** Signed out: forget everything. */
  const stop = () => {
    wanted = false
    clearTimeout(countsTimer)
    connecting = false
    drop()
    state.value = empty()
  }
  /** The language was switched: ask for the texts again, and for the next ones in that language. */
  const relocalize = () => {
    if (!wanted) return
    send({ type: 'locale', lang: lang() })
    if (state.value.loaded) void sync().catch(() => {})
  }

  /** Another organizer was opened, or the dashboard was entered or left: show that bell, and have the socket send its news from now on. */
  const rescope = () => {
    if (!wanted) return
    generation++
    // The switcher's counts are for every organizer: they stay.
    Object.assign(state.value, { items: [], unread: 0, capped: false, cursor: null, loaded: false, loadingMore: false })
    send({ type: 'organizer', id: scope(), personal: !scope() })
    void sync().catch(() => {})
  }

  return { state, sync, loadMore, markRead, markAllRead, readPage, start, stop, relocalize, rescope, scope }
}
