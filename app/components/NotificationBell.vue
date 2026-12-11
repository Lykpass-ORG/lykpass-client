<script setup lang="ts">
import { Bell, CheckCheck, PartyPopper, ShieldAlert, ShieldCheck, Ticket, UserCog, Users, X } from 'lucide-vue-next'
import type { Component } from 'vue'
import type { ApiNotification } from '~/utils/api'
import type { OrgNotification } from '~/composables/useNotifications'

/**
 * The bell: the account's notifications from the API, live (useNotifications), newest first.
 * A page may add reminders of its own below them through `extras` (the organizer dashboard does).
 */
export interface BellExtra { id: string; icon: Component; tone: string; title: string; text: string; read: boolean; open: () => void }
const props = withDefaults(defineProps<{ extras?: BellExtra[]; /** Size and colour of the button, to match the bar it sits in. */ buttonClass?: string }>(), { extras: () => [], buttonClass: 'h-9 w-9' })
const emit = defineEmits<{ readAll: [] }>()

const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 380, estHeight: 420 })
const { t } = useI18n()
const orgPath = useOrgPath()
const auth = useAuth()
const { state, loadMore, markRead, markAllRead } = useNotifications()

const look: Record<string, { icon: Component; tone: string }> = {
  security: { icon: ShieldAlert, tone: 'bg-warn text-white' },
  team: { icon: Users, tone: 'bg-brand text-on-brand' },
  organizer: { icon: PartyPopper, tone: 'bg-ok text-white' },
  account: { icon: UserCog, tone: 'bg-ok text-white' },
  verification: { icon: ShieldCheck, tone: 'bg-ok text-white' },
  orders: { icon: Ticket, tone: 'bg-brand text-on-brand' },
}
const lookOf = (n: ApiNotification) => look[n.category] ?? { icon: Bell, tone: 'bg-grp text-ink' }

/** Where a notification leads, when there is somewhere useful to go. */
const target = (n: ApiNotification): { path: string; query?: Record<string, string> } | null => {
  if (n.category === 'security') return { path: auth.hasWorkspace.value ? '/organizer/settings' : '/account', query: { tab: 'security' } }
  if (n.type === 'team.invitation_accepted' || n.type === 'team.member_left') return { path: '/organizer/team' }
  if (n.type === 'team.role_changed' || n.type === 'organizer.profile_created') return { path: '/organizer' }
  if (n.type.startsWith('payouts.') || n.type.startsWith('verification.')) return { path: '/organizer/payouts/accounts' } // all about the account
  if (n.type === 'organizer.country_changed') return { path: '/organizer/settings' }
  if (n.type === 'orders.sold') return { path: '/organizer/attendees', query: { tab: 'orders' } }
  if (n.type.startsWith('orders.')) return { path: '/tickets' } // the buyer's own tickets
  return null
}
const openItem = (n: OrgNotification) => {
  void markRead(n.id)
  const to = target(n)
  if (!to) return
  close()
  // News about one organizer opens in that organizer, whichever one is open now.
  const org = n.organizer_id && auth.state.value.workspaces.some((w) => w.organizer_id === n.organizer_id) ? n.organizer_id : null
  void navigateTo(orgPath(to, org))
}

// Recomputed each time the panel opens, so "5 minutes ago" is true when it is read.
const now = ref(Date.now())
watch(open, (v) => { if (v) now.value = Date.now() })
const ago = (iso: string) => {
  const seconds = Math.max(0, (now.value - new Date(iso).getTime()) / 1000)
  if (seconds < 45) return t('notifications.now')
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' })
  if (seconds < 3600) return rtf.format(-Math.max(1, Math.round(seconds / 60)), 'minute')
  if (seconds < 86_400) return rtf.format(-Math.round(seconds / 3600), 'hour')
  if (seconds < 7 * 86_400) return rtf.format(-Math.round(seconds / 86_400), 'day')
  return fmtDate(iso, { day: 'numeric', month: 'short' })
}

const unread = computed(() => state.value.unread + props.extras.filter((x) => !x.read).length)
const badge = computed(() => (state.value.capped || unread.value > 99 ? '99+' : String(unread.value)))
const any = computed(() => state.value.items.length + props.extras.length > 0)
const readAll = () => { void markAllRead(); emit('readAll') }
</script>

<template>
  <div>
    <button ref="trigger" type="button" class="relative grid shrink-0 place-items-center rounded-full text-ink/75 transition-colors hover:bg-tint hover:text-ink" :class="buttonClass" :aria-label="unread ? t('notifications.unread', { n: badge }) : t('notifications.title')" aria-haspopup="dialog" :aria-expanded="open" @click="toggle">
      <Bell class="h-[1.15rem] w-[1.15rem]" aria-hidden />
      <span v-if="unread" class="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-tag bg-bad px-1 text-[0.62rem] font-semibold leading-none text-white">{{ badge }}</span>
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="dialog" :aria-label="t('notifications.title')" class="pop-panel pointer-events-auto flex flex-col overflow-hidden border border-sep bg-surface/95 text-ink shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 max-h-[80dvh] rounded-t-panel' : 'rounded-panel'" :style="sheet ? undefined : style">
            <div class="flex shrink-0 flex-wrap items-center justify-between gap-x-2 px-4 pb-2 pt-3.5">
              <h2 class="font-display text-lg font-semibold">{{ t('notifications.title') }}</h2>
              <!-- Phones: the sheet has its own way out, in reach of a thumb; "mark all" takes the line below. -->
              <button v-if="sheet" type="button" class="-mr-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint text-ink/80 active:bg-tint-2" :aria-label="t('common.close')" @click="close(true)"><X class="h-5 w-5" aria-hidden /></button>
              <button type="button" class="-ml-2.5 inline-flex shrink-0 items-center gap-1.5 rounded-tag px-2.5 py-1 text-sm font-semibold text-brand-ink hover:bg-tint active:bg-tint disabled:opacity-40 max-sm:min-h-10 max-sm:basis-full" :disabled="!unread" @click="readAll"><CheckCheck class="h-4 w-4" aria-hidden /> {{ t('notifications.markAll') }}</button>
            </div>
            <ul v-if="any" class="min-h-0 flex-1 divide-y divide-sep overflow-y-auto overscroll-contain max-sm:pb-[env(safe-area-inset-bottom)]" aria-live="polite">
              <li v-for="n in state.items" :key="n.id"><button type="button" class="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-tint/60 active:bg-tint/60" @click="openItem(n)">
                <span class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-ctl" :class="lookOf(n).tone"><component :is="lookOf(n).icon" class="h-4 w-4" aria-hidden /></span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-start gap-2 text-sm font-semibold"><span class="min-w-0 break-words">{{ n.title }}</span><i v-if="!n.is_read" class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" role="img" :aria-label="t('notifications.unreadDot')" /></span>
                  <span class="block break-words text-sm text-mute">{{ n.body }}</span>
                  <time class="mt-0.5 block text-xs text-mute/80" :datetime="n.created_at">{{ ago(n.created_at) }}</time>
                </span>
              </button></li>
              <li v-if="state.cursor"><button type="button" class="w-full px-4 py-3 text-center text-sm font-semibold text-brand-ink hover:bg-tint/60 disabled:opacity-50" :disabled="state.loadingMore" @click="loadMore().catch(() => {})">{{ t('notifications.more') }}</button></li>
              <li v-for="x in extras" :key="x.id"><button type="button" class="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-tint/60 active:bg-tint/60" @click="close(); x.open()">
                <span class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-ctl" :class="x.tone"><component :is="x.icon" class="h-4 w-4" aria-hidden /></span>
                <span class="min-w-0 flex-1"><span class="flex items-start gap-2 text-sm font-semibold"><span class="min-w-0 break-words">{{ x.title }}</span><i v-if="!x.read" class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" role="img" :aria-label="t('notifications.unreadDot')" /></span><span class="block break-words text-sm text-mute">{{ x.text }}</span></span>
              </button></li>
            </ul>
            <p v-else class="px-4 pb-8 pt-4 text-center text-sm text-mute">{{ t('notifications.empty') }}</p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
