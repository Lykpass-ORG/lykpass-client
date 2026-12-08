<script setup lang="ts">
import { AlertCircle, Bell, CheckCheck, Link2Off, RotateCcw, UserPlus } from 'lucide-vue-next'
import type { Component } from 'vue'
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 380, estHeight: 420 })
const { t } = useI18n()
const localePath = useLocalePath()
const list = useOrgEvents()
const orders = useOrders()
const org = useOrganizer()
const read = ref<string[]>([])
onMounted(() => { try { read.value = JSON.parse(localStorage.getItem('org:notif-read') ?? '[]') } catch { /* private mode */ } })
interface N { id: string; icon: Component; tone: string; title: string; text: string; to: string }
const items = computed<N[]>(() => {
  const out: N[] = []
  for (const e of list.value) {
    for (const x of e.tiers) if (x.remaining > 0 && x.remaining / x.capacity <= 0.12) out.push({ id: `low-${e.slug}-${x.id}-${x.remaining}`, icon: AlertCircle, tone: 'bg-warn text-white', title: t('org.notifications.lowTitle'), text: t('org.notifications.lowText', { tier: x.name, title: e.title, n: fmtNumber(x.remaining) }), to: '/organizer/attendees' })
  }
  for (const o of orders.value.filter((o) => o.status === 'refund-requested' && list.value.some((e) => e.slug === o.eventSlug)))
    out.push({ id: `refund-${o.id}`, icon: RotateCcw, tone: 'bg-bad text-white', title: t('org.notifications.refundTitle'), text: t('org.notifications.refundText', { tier: o.tierName, id: o.id }), to: '/organizer/attendees' })
  if (list.value.some((e) => e.format !== 'in-person') && !org.value.lyklukLinked) out.push({ id: 'lykluk', icon: Link2Off, tone: 'bg-brand text-on-brand', title: t('org.notifications.streamTitle'), text: t('org.notifications.streamText'), to: '/organizer/stream' })
  for (const g of org.value.guests.slice(-3)) out.push({ id: `guest-${g.id}`, icon: UserPlus, tone: 'bg-ok text-white', title: t('org.notifications.guestTitle'), text: t('org.notifications.guestText', { name: g.name }), to: '/organizer/attendees?tab=guestlist' })
  return out
})
const unread = computed(() => items.value.filter((i) => !read.value.includes(i.id)))
const mark = (ids: string[]) => { read.value = [...new Set([...read.value, ...ids])]; try { localStorage.setItem('org:notif-read', JSON.stringify(read.value)) } catch { /* private mode */ } }
const openItem = (n: N) => { mark([n.id]); close(); navigateTo(localePath(n.to)) }
</script>

<template>
  <div>
    <button ref="trigger" type="button" class="relative grid h-9 w-9 place-items-center rounded-full text-ink/75 transition-colors hover:bg-tint hover:text-ink" :aria-label="unread.length ? t('org.notifications.unread', { n: unread.length }) : t('org.notifications.title')" aria-haspopup="dialog" :aria-expanded="open" @click="toggle">
      <Bell class="h-[1.15rem] w-[1.15rem]" aria-hidden />
      <span v-if="unread.length" class="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-bad px-1 text-[0.62rem] font-bold leading-none text-white">{{ unread.length > 9 ? '9+' : unread.length }}</span>
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="dialog" :aria-label="t('org.notifications.title')" class="pop-panel pointer-events-auto overflow-hidden border border-sep bg-surface/95 shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 max-h-[75vh] rounded-t-[28px]' : 'rounded-[20px]'" :style="sheet ? undefined : style">
            <div class="flex items-center justify-between px-4 pb-2 pt-3.5"><h2 class="font-display text-lg font-bold">{{ t('org.notifications.title') }}</h2><button type="button" class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold text-brand-ink hover:bg-tint disabled:opacity-40" :disabled="!unread.length" @click="mark(items.map((i) => i.id))"><CheckCheck class="h-4 w-4" aria-hidden /> {{ t('org.notifications.markAll') }}</button></div>
            <ul v-if="items.length" class="max-h-[22rem] divide-y divide-sep overflow-y-auto">
              <li v-for="n in items" :key="n.id"><button type="button" class="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-tint/60" @click="openItem(n)">
                <span class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[10px]" :class="n.tone"><component :is="n.icon" class="h-4 w-4" aria-hidden /></span>
                <span class="min-w-0 flex-1"><span class="flex items-center gap-2 text-sm font-semibold">{{ n.title }}<i v-if="!read.includes(n.id)" class="h-2 w-2 rounded-full bg-brand" :aria-label="t('org.notifications.unreadDot')" /></span><span class="block text-sm text-mute">{{ n.text }}</span></span>
              </button></li>
            </ul>
            <p v-else class="px-4 pb-8 pt-4 text-center text-sm text-mute">{{ t('org.notifications.empty') }}</p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
