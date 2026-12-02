import { CalendarPlus, Megaphone, Radio, Users, LayoutDashboard, LifeBuoy, Wallet, UsersRound, Inbox, Settings } from 'lucide-vue-next'
import type { Component } from 'vue'

export type OrgRole = 'owner' | 'manager' | 'door'
export interface OrgLink { name: string; href: string; icon: Component; exact?: boolean; roles?: string[] }
export interface NavSection { title: string; links: OrgLink[] }

/** What each team role can open. Door staff check people in and nothing else. */
export const roleInfo: Record<OrgRole, { label: string; blurb: string }> = {
  owner: { label: 'Owner', blurb: 'Everything, including payouts and the team.' },
  manager: { label: 'Manager', blurb: 'Events, attendees, marketing and streams. No payouts or team.' },
  door: { label: 'Door staff', blurb: 'Check people in at the door. Nothing else.' },
}

export const orgSections: NavSection[] = [
  { title: 'Overview', links: [{ name: 'Dashboard', href: '/organizer', icon: LayoutDashboard, exact: true, roles: ['owner', 'manager'] }] },
  { title: 'Events', links: [{ name: 'Create event', href: '/organizer/new', icon: CalendarPlus, roles: ['owner', 'manager'] }, { name: 'Attendees and guest list', href: '/organizer/attendees', icon: Users }] },
  { title: 'Grow', links: [{ name: 'Marketing', href: '/organizer/marketing', icon: Megaphone, roles: ['owner', 'manager'] }, { name: 'Stream hub', href: '/organizer/stream', icon: Radio, roles: ['owner', 'manager'] }] },
  { title: 'Business', links: [{ name: 'Payouts', href: '/organizer/payouts', icon: Wallet, roles: ['owner'] }, { name: 'Team and roles', href: '/organizer/team', icon: UsersRound, roles: ['owner'] }, { name: 'Profile and settings', href: '/organizer/settings', icon: Settings }] },
]
export const orgHelp: OrgLink = { name: 'Help and support', href: '/support', icon: LifeBuoy }

const flat = (secs: NavSection[]) => secs.flatMap((s) => s.links)
export function linkActive(l: OrgLink, path: string): boolean { return l.exact ? path === l.href : path === l.href || path.startsWith(`${l.href}/`) }
export function orgLinkActive(l: OrgLink, path: string): boolean { return linkActive(l, path) }
export function titleFor(secs: NavSection[], path: string, fallback = 'Dashboard'): string {
  const hit = flat(secs).filter((l) => linkActive(l, path)).sort((a, b) => b.href.length - a.href.length)[0]
  return hit?.name ?? fallback
}
export function orgTitleFor(path: string): string { return path.startsWith('/organizer/events/') ? 'Manage event' : titleFor(orgSections, path) }
export const roleAllows = (l: { roles?: string[] }, role: string) => !l.roles || l.roles.includes(role)
export function routeAllowed(path: string, role: OrgRole): boolean {
  if (role === 'owner') return true
  const hit = flat(orgSections).filter((l) => linkActive(l, path)).sort((a, b) => b.href.length - a.href.length)[0]
  if (!hit) return path.startsWith('/organizer/events/') ? role !== 'door' : true
  return roleAllows(hit, role)
}
export const homeFor = (role: OrgRole) => (role === 'door' ? '/organizer/attendees' : '/organizer')
export { Inbox }

