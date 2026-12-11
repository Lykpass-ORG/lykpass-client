import { Landmark, CalendarDays, CalendarPlus, Megaphone, Radio, Users, LayoutDashboard, MessageCircleQuestionMark, Wallet, UsersRound, Inbox, Settings, History, TicketPercent } from 'lucide-vue-next'
import type { Component } from 'vue'

export type OrgRole = 'owner' | 'manager' | 'door'
/** `name` and `title` are i18n keys, translated at render time so a language switch re-renders them. `href` is the raw (unprefixed) path. */
export interface OrgLink { name: string; href: string; icon: Component; exact?: boolean; roles?: string[] }
export interface NavSection { title: string; links: OrgLink[] }

/** What each team role can open. Door staff check people in and nothing else. Values are i18n keys. */
export const roleInfo: Record<OrgRole, { label: string; blurb: string }> = {
  owner: { label: 'org.roles.owner.label', blurb: 'org.roles.owner.blurb' },
  manager: { label: 'org.roles.manager.label', blurb: 'org.roles.manager.blurb' },
  door: { label: 'org.roles.door.label', blurb: 'org.roles.door.blurb' },
}
export const orgRoles = Object.keys(roleInfo) as OrgRole[]
export const roleLabel = (r: OrgRole) => tr(roleInfo[r].label)
export const roleBlurb = (r: OrgRole) => tr(roleInfo[r].blurb)

export const orgSections: NavSection[] = [
  { title: 'org.nav.overview', links: [{ name: 'org.nav.dashboard', href: '/organizer', icon: LayoutDashboard, exact: true, roles: ['owner', 'manager'] }] },
  { title: 'org.nav.events', links: [{ name: 'org.nav.myEvents', href: '/organizer/events', icon: CalendarDays, roles: ['owner', 'manager'] }, { name: 'org.nav.createEvent', href: '/organizer/new', icon: CalendarPlus, roles: ['owner', 'manager'] }, { name: 'org.nav.attendees', href: '/organizer/attendees', icon: Users }] },
  { title: 'org.nav.grow', links: [{ name: 'coupons.title', href: '/organizer/coupons', icon: TicketPercent, roles: ['owner', 'manager'] }, { name: 'org.nav.marketing', href: '/organizer/marketing', icon: Megaphone, roles: ['owner', 'manager'] }, { name: 'org.nav.stream', href: '/organizer/stream', icon: Radio, roles: ['owner', 'manager'] }] },
  { title: 'org.nav.business', links: [{ name: 'org.nav.payouts', href: '/organizer/payouts', icon: Wallet, exact: true, roles: ['owner'] }, { name: 'org.nav.payoutAccounts', href: '/organizer/payouts/accounts', icon: Landmark, roles: ['owner'] }, { name: 'org.nav.team', href: '/organizer/team', icon: UsersRound, roles: ['owner'] }, { name: 'org.nav.activity', href: '/organizer/activity', icon: History, roles: ['owner'] }, { name: 'org.nav.settings', href: '/organizer/settings', icon: Settings }] },
]
export const orgHelp: OrgLink = { name: 'org.nav.help', href: '/support', icon: MessageCircleQuestionMark }

/*
 * The organizer being worked in is part of the address: /organizer/<id>/payouts. Links and navigation
 * data are written without it ("/organizer/payouts") and get it added when they are turned into a real
 * address (useOrgPath). Pages that belong to no organizer yet (onboarding) keep theirs.
 */
/** An organizer id as it appears in the address. */
export const ORG_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const OUTSIDE_ORG = new Set(['onboarding'])
/**
 * "/de/organizer/<id>/payouts" → { org: "<id>", rel: "/organizer/payouts" }. Without an id in the
 * address (an old link, "/organizer"), `org` is null and `rel` is the path as it is.
 */
export function splitOrgPath(path: string): { org: string | null; rel: string } {
  const p = stripLocale(path)
  const m = /^\/organizer\/([^/?#]+)(.*)$/.exec(p)
  if (!m || !ORG_ID.test(m[1]!)) return { org: null, rel: p }
  return { org: m[1]!.toLowerCase(), rel: `/organizer${m[2]}` }
}
/** A path inside the dashboard, without language or organizer: what the navigation data is written in. */
export const orgRel = (path: string) => splitOrgPath(path).rel
/** "/organizer/attendees?tab=x" → "/organizer/<id>/attendees?tab=x". Any other path is returned as it is. */
export function withOrg(path: string, id: string | null | undefined): string {
  const m = /^\/organizer(?=$|[/?#])(.*)$/.exec(path)
  if (!id || !m) return path
  const first = m[1]!.replace(/^\//, '').split(/[/?#]/)[0]!
  if (OUTSIDE_ORG.has(first) || ORG_ID.test(first)) return path
  return `/organizer/${id}${m[1]}`
}

const flat = (secs: NavSection[]) => secs.flatMap((s) => s.links)
/** Paths may carry a language prefix and an organizer (/de/organizer/<id>/...); both are stripped before comparing. */
export function linkActive(l: OrgLink, path: string): boolean { const p = orgRel(path); return l.exact ? p === l.href : p === l.href || p.startsWith(`${l.href}/`) }
export function orgLinkActive(l: OrgLink, path: string): boolean { return linkActive(l, path) }
/** The translated page title for a path. */
export function titleFor(secs: NavSection[], path: string, fallback = 'org.nav.dashboard'): string {
  const hit = flat(secs).filter((l) => linkActive(l, path)).sort((a, b) => b.href.length - a.href.length)[0]
  return tr(hit?.name ?? fallback)
}
export function orgTitleFor(path: string): string {
  const rel = orgRel(path)
  if (rel === '/organizer/notifications') return tr('notifications.title')
  return rel.startsWith('/organizer/events/') ? tr('org.nav.manageEvent') : titleFor(orgSections, path)
}
export const roleAllows = (l: { roles?: string[] }, role: string) => !l.roles || l.roles.includes(role)
export function routeAllowed(path: string, role: OrgRole): boolean {
  if (role === 'owner') return true
  const p = orgRel(path)
  const hit = flat(orgSections).filter((l) => linkActive(l, p)).sort((a, b) => b.href.length - a.href.length)[0]
  if (!hit) return true
  return roleAllows(hit, role)
}
/** The raw home path for a role; turn it into an address with useOrgPath before navigating. */
export const homeFor = (role: OrgRole) => (role === 'door' ? '/organizer/attendees' : '/organizer')
export { Inbox }
