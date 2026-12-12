import { Compass, Heart, House, Settings, Ticket } from 'lucide-vue-next'
import type { Component } from 'vue'
import { homeFor, roleLabel, type OrgRole } from '~/composables/useOrgNav'
import type { ApiOrder, ApiOrderEvent, ApiOrdersOverview, ApiTicket } from '~/utils/api'

/*
 * The buyer's side of LykPass, for everyone with an account: Home (/account), My tickets, Saved, Settings.
 * An organizer is a buyer too. Which side someone is on is only ever the address (/organizer/** or not):
 * there is no mode to switch, just two places and links between them (<MeAccountMenu>, <OrgAccountMenu>).
 */

export interface MeLink { id: 'home' | 'tickets' | 'saved' | 'settings'; to: string; icon: Component }
/** The four places, as they stand on the side (wide screens) and in the account menu. */
export const ME_LINKS: MeLink[] = [
  { id: 'home', to: '/account', icon: House },
  { id: 'tickets', to: '/tickets', icon: Ticket },
  { id: 'saved', to: '/saved', icon: Heart },
  { id: 'settings', to: '/account/settings', icon: Settings },
]
/** Which of them an address (without its language) belongs to. A booking is part of My tickets. */
export const meLinkAt = (address: string): MeLink['id'] | null => {
  const path = address.replace(/(.)\/$/, '$1')
  if (path === '/account') return 'home'
  if (path === '/tickets' || path.startsWith('/orders/')) return 'tickets'
  if (path === '/saved') return 'saved'
  return path.startsWith('/account/settings') ? 'settings' : null
}

/** The bar at the bottom of phones and tablets: there is no side or wide header there, so the way to the catalogue is in it. */
export const ME_TABS: { id: MeLink['id'] | 'discover'; to: string; icon: Component }[] = [
  ME_LINKS[0]!, { id: 'discover', to: '/events', icon: Compass }, ME_LINKS[1]!, ME_LINKS[2]!,
]
export const meTabAt = (address: string) => (address.replace(/(.)\/$/, '$1') === '/events' ? 'discover' : meLinkAt(address))

/* ---- which side was used last on this device: where signing in leads when nothing else says ---- */
const SIDE = 'lyk-side'
export type Side = 'organizer' | 'customer'
export const lastSide = (): Side | null => { try { const v = localStorage.getItem(SIDE); return v === 'organizer' || v === 'customer' ? v : null } catch { return null } }
/** Called on every navigation. Pages that belong to neither side (the catalogue, help) change nothing. */
export const noteSide = (path: string) => {
  const side: Side | null = /^\/organizer(\/|$)/.test(path) ? 'organizer' : meLinkAt(path) ? 'customer' : null
  if (side) try { localStorage.setItem(SIDE, side) } catch { /* private mode */ }
}

/* ---- Home ---- */
/** One event someone is going to: every order they have for it, and all its tickets together. */
export interface Outing { event: ApiOrderEvent; orders: ApiOrder[]; tickets: ApiTicket[]; admits: number }
export const toOutings = (orders: ApiOrder[]): Outing[] => {
  const by = new Map<string, Outing>()
  for (const o of orders) {
    const found = by.get(o.event.id)
    if (found) { found.orders.push(o); found.tickets.push(...o.tickets); found.admits += o.admits } else by.set(o.event.id, { event: o.event, orders: [o], tickets: [...o.tickets], admits: o.admits })
  }
  return [...by.values()]
}

interface OverviewState { data: ApiOrdersOverview | null; failed: boolean; loading: boolean; at: number; user: string | null }
/**
 * What is next for the signed-in buyer (GET /orders/overview), shared by Home and the count beside
 * My tickets. Read again when it is a minute old and someone looks, and at once with `load(true)`.
 */
export function useOverview() {
  const state = useState<OverviewState>('me-overview', () => ({ data: null, failed: false, loading: false, at: 0, user: null }))
  const api = useApi()
  const auth = useAuth()
  const load = async (fresh = false) => {
    const user = auth.state.value.user?.id ?? null
    if (!user) return
    if (state.value.user !== user) state.value = { data: null, failed: false, loading: false, at: 0, user } // never the last person's
    if (state.value.loading || (!fresh && state.value.data && Date.now() - state.value.at < 60_000)) return
    state.value.loading = true
    try {
      const { data } = await api.get<ApiOrdersOverview>('/orders/overview', true)
      if (state.value.user === user) Object.assign(state.value, { data, failed: false, at: Date.now() })
    } catch { if (state.value.user === user) state.value.failed = !state.value.data } finally { state.value.loading = false }
  }
  return { state, load, outings: computed(() => toOutings(state.value.data?.upcoming ?? [])) }
}

/** The time, kept current to the minute while a page is open, for "today", "in 3 days" and "on now". */
export function useNow() {
  const now = ref(Date.now())
  let timer: ReturnType<typeof setInterval> | undefined
  const tick = () => { now.value = Date.now() }
  onMounted(() => { timer = setInterval(tick, 30_000); document.addEventListener('visibilitychange', tick) })
  onBeforeUnmount(() => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) })
  return now
}
const dayIn = (at: number | string, zone: string) => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at)).split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!) / 86_400_000
}
/** Whole days until an event starts, counted on the calendar where it happens. 0 = today, below 0 = it began before today. */
export const daysUntil = (e: { starts_at: string; timezone: string }, now: number) => dayIn(e.starts_at, e.timezone) - dayIn(now, e.timezone)
/** Doors are open (or it has started) and it has not ended. */
export const onNow = (e: { starts_at: string; ends_at: string }, now: number) => new Date(e.starts_at).getTime() <= now && new Date(e.ends_at).getTime() > now
/** "today", "tomorrow", "in 3 days", "in 4 months", in the reader's language. */
export const untilLabel = (days: number) => {
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' })
  return days < 45 ? rtf.format(Math.max(0, days), 'day') : rtf.format(Math.round(days / 30.4), 'month')
}
export const upperFirst = (s: string) => s.charAt(0).toLocaleUpperCase(intlLocale()) + s.slice(1)

/** Adding an event someone has a ticket for to their calendar, and finding the way there. */
export function useOutingLinks() {
  const localePath = useLocalePath()
  const abs = useAbsoluteUrl()
  const FORMAT = { IN_PERSON: 'in-person', ONLINE: 'online', HYBRID: 'hybrid' } as const
  const calendar = (e: ApiOrderEvent) => googleCalendarUrl({ id: e.id, title: e.title, summary: '', status: 'scheduled', format: FORMAT[e.format], venue: e.venue, address: e.address, city: e.city, startsAt: e.starts_at, endsAt: e.ends_at, timezone: e.timezone }, abs(localePath(`/events/${e.slug}`)))
  const directions = (e: ApiOrderEvent) => (e.format !== 'ONLINE' && (e.venue || e.address || e.city) ? mapsUrl({ venue: e.venue, address: e.address, city: e.city, latitude: null, longitude: null, placeId: null }) : '')
  return { calendar, directions }
}

/* ---- the organizer side, seen from here ---- */
export interface MyOrganizer { id: string; name: string; logo?: string | null; role: string; to: string; unread: string }
/** The organizers someone runs or works for, the one opened last first: the way over from the buyer's side. */
export function useMyOrganizers() {
  const { t } = useI18n()
  const auth = useAuth()
  const localePath = useLocalePath()
  const orgPath = useOrgPath()
  const { state: inbox } = useNotifications()
  const last = computed(() => auth.activeWorkspace.value?.organizer_id)
  const list = computed<MyOrganizer[]>(() => [...auth.state.value.workspaces]
    .sort((a, b) => Number(b.organizer_id === last.value) - Number(a.organizer_id === last.value) || a.organizer_name.localeCompare(b.organizer_name, undefined, { sensitivity: 'base' }))
    .map((w) => {
      const role = w.role.toLowerCase() as OrgRole
      const c = inbox.value.byOrganizer[w.organizer_id]
      return {
        id: w.organizer_id, name: w.organizer_name, logo: w.logo_url, to: orgPath(homeFor(role), w.organizer_id),
        role: w.is_account_owner ? t('org.workspace.owner') : roleLabel(role), unread: c ? (c.capped ? '99+' : String(c.count)) : '',
      }
    }))
  const unread = computed(() => list.value.reduce((n, o) => n + (inbox.value.byOrganizer[o.id]?.count ?? 0), 0))
  /** No organizer yet: where to start one, or to finish what was started. */
  const start = computed(() => (auth.isOrganizer.value
    ? { to: localePath('/organizer/onboarding'), label: t('me.org.finish'), hint: t('me.org.finishHint') }
    : { to: localePath('/organizer'), label: t('me.org.create'), hint: t('me.org.createHint') }))
  return { list, unread, start }
}
