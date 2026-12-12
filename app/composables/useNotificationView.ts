import { Bell, CalendarCheck, Megaphone, PartyPopper, ShieldAlert, ShieldCheck, Ticket, UserCog, Users, Wallet } from 'lucide-vue-next'
import type { Component } from 'vue'
import type { ApiNotification } from '~/utils/api'
import type { OrgNotification } from '~/composables/useNotifications'

const looks: Record<string, { icon: Component; tone: string }> = {
  security: { icon: ShieldAlert, tone: 'bg-warn text-white' },
  team: { icon: Users, tone: 'bg-brand text-on-brand' },
  organizer: { icon: PartyPopper, tone: 'bg-ok text-white' },
  account: { icon: UserCog, tone: 'bg-ok text-white' },
  verification: { icon: ShieldCheck, tone: 'bg-ok text-white' },
  orders: { icon: Ticket, tone: 'bg-brand text-on-brand' },
  events: { icon: CalendarCheck, tone: 'bg-ok text-white' },
  payouts: { icon: Wallet, tone: 'bg-info text-white' },
  marketing: { icon: Megaphone, tone: 'bg-brand text-on-brand' },
}

/**
 * How a notification looks and where it leads, shared by the bell and the All notifications page:
 * its icon, where tapping it goes (if anywhere useful), and "5 minutes ago".
 */
export function useNotificationView() {
  const { t } = useI18n()
  const auth = useAuth()
  const orgPath = useOrgPath()
  const { markRead, scope } = useNotifications()

  const lookOf = (n: ApiNotification) => looks[n.category] ?? { icon: Bell, tone: 'bg-grp text-ink' }

  /** Where a notification leads, when there is somewhere useful to go. */
  const target = (n: ApiNotification): { path: string; query?: Record<string, string> } | null => {
    // The same account either way: stay on the side the bell was opened from.
    if (n.category === 'security') return { path: scope() ? '/organizer/settings' : '/account/settings', query: { tab: 'security' } }
    if (n.type === 'team.invitation_accepted' || n.type === 'team.member_left') return { path: '/organizer/team' }
    if (n.type === 'team.role_changed' || n.type === 'organizer.profile_created') return { path: '/organizer' }
    // Held back or disputed: the Payouts page says what and why.
    if (/^payouts\.(held|event_held|released|event_released|dispute_)/.test(n.type)) return { path: '/organizer/payouts' }
    if (n.type.startsWith('payouts.') || n.type.startsWith('verification.')) return { path: '/organizer/payouts/accounts' } // all about the account
    if (n.type === 'organizer.country_changed') return { path: '/organizer/settings' }
    if (n.type === 'events.published' && typeof n.data.event_id === 'string') return { path: `/organizer/events/${n.data.event_id}` }
    if (n.category === 'marketing') return { path: '/organizer/marketing', query: { tab: 'sent' } }
    if (n.type === 'orders.sold') return { path: '/organizer/attendees', query: { tab: 'orders' } }
    if (n.type.startsWith('orders.')) return { path: '/tickets' } // the buyer's own tickets
    return null
  }

  /** Mark it read and go where it leads. Returns false when there is nowhere to go. */
  const openItem = (n: OrgNotification) => {
    void markRead(n.id, n)
    const to = target(n)
    if (!to) return false
    // News about one organizer opens in that organizer, whichever one is open now.
    const org = n.organizer_id && auth.state.value.workspaces.some((w) => w.organizer_id === n.organizer_id) ? n.organizer_id : null
    void navigateTo(orgPath(to, org))
    return true
  }

  /** "Just now", "5 minutes ago", "3 days ago", then the date. `now` is when the list was looked at. */
  const ago = (iso: string, now: number) => {
    const seconds = Math.max(0, (now - new Date(iso).getTime()) / 1000)
    if (seconds < 45) return t('notifications.now')
    const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' })
    if (seconds < 3600) return rtf.format(-Math.max(1, Math.round(seconds / 60)), 'minute')
    if (seconds < 86_400) return rtf.format(-Math.round(seconds / 3600), 'hour')
    if (seconds < 7 * 86_400) return rtf.format(-Math.round(seconds / 86_400), 'day')
    return fmtDate(iso, { day: 'numeric', month: 'short' })
  }

  return { lookOf, target, openItem, ago }
}
