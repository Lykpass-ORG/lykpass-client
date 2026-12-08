import { CalendarPlus, Megaphone, Radio, Users, LayoutDashboard, LifeBuoy, Wallet, UsersRound, Inbox, Settings } from 'lucide-vue-next'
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
  { title: 'org.nav.events', links: [{ name: 'org.nav.createEvent', href: '/organizer/new', icon: CalendarPlus, roles: ['owner', 'manager'] }, { name: 'org.nav.attendees', href: '/organizer/attendees', icon: Users }] },
  { title: 'org.nav.grow', links: [{ name: 'org.nav.marketing', href: '/organizer/marketing', icon: Megaphone, roles: ['owner', 'manager'] }, { name: 'org.nav.stream', href: '/organizer/stream', icon: Radio, roles: ['owner', 'manager'] }] },
  { title: 'org.nav.business', links: [{ name: 'org.nav.payouts', href: '/organizer/payouts', icon: Wallet, roles: ['owner'] }, { name: 'org.nav.team', href: '/organizer/team', icon: UsersRound, roles: ['owner'] }, { name: 'org.nav.settings', href: '/organizer/settings', icon: Settings }] },
]
export const orgHelp: OrgLink = { name: 'org.nav.help', href: '/support', icon: LifeBuoy }

const flat = (secs: NavSection[]) => secs.flatMap((s) => s.links)
/** Paths may carry a language prefix (/de/organizer/...); it is stripped before comparing. */
export function linkActive(l: OrgLink, path: string): boolean { const p = stripLocale(path); return l.exact ? p === l.href : p === l.href || p.startsWith(`${l.href}/`) }
export function orgLinkActive(l: OrgLink, path: string): boolean { return linkActive(l, path) }
/** The translated page title for a path. */
export function titleFor(secs: NavSection[], path: string, fallback = 'org.nav.dashboard'): string {
  const hit = flat(secs).filter((l) => linkActive(l, path)).sort((a, b) => b.href.length - a.href.length)[0]
  return tr(hit?.name ?? fallback)
}
export function orgTitleFor(path: string): string { return stripLocale(path).startsWith('/organizer/events/') ? tr('org.nav.manageEvent') : titleFor(orgSections, path) }
export const roleAllows = (l: { roles?: string[] }, role: string) => !l.roles || l.roles.includes(role)
export function routeAllowed(path: string, role: OrgRole): boolean {
  if (role === 'owner') return true
  const p = stripLocale(path)
  const hit = flat(orgSections).filter((l) => linkActive(l, p)).sort((a, b) => b.href.length - a.href.length)[0]
  if (!hit) return p.startsWith('/organizer/events/') ? role !== 'door' : true
  return roleAllows(hit, role)
}
/** The raw home path for a role; localize it (localePath/localize) before navigating. */
export const homeFor = (role: OrgRole) => (role === 'door' ? '/organizer/attendees' : '/organizer')
export { Inbox }
