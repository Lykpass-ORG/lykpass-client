<script setup lang="ts">
import { AlertCircle, Link2Off, RotateCcw, UserPlus } from 'lucide-vue-next'
import type { BellExtra } from '~/components/NotificationBell.vue'

/**
 * The dashboard's bell: the account's live notifications (NotificationBell), followed by reminders
 * worked out from what is on this device (a tier about to sell out, a refund waiting, ...).
 */
const { t } = useI18n()
const orgPath = useOrgPath()
const list = usePublicOrgEvents()
const orders = useOrders()
const org = useOrganizer()
const read = ref<string[]>([])
onMounted(() => { try { read.value = JSON.parse(localStorage.getItem('org:notif-read') ?? '[]') } catch { /* private mode */ } })
const mark = (ids: string[]) => { read.value = [...new Set([...read.value, ...ids])]; try { localStorage.setItem('org:notif-read', JSON.stringify(read.value)) } catch { /* private mode */ } }

type Reminder = Omit<BellExtra, 'read' | 'open'> & { to: string }
const reminders = computed<BellExtra[]>(() => {
  const out: Reminder[] = []
  for (const e of list.value) {
    for (const x of e.tiers) if (x.remaining > 0 && x.remaining / x.capacity <= 0.12) out.push({ id: `low-${e.slug}-${x.id}-${x.remaining}`, icon: AlertCircle, tone: 'bg-warn text-white', title: t('org.notifications.lowTitle'), text: t('org.notifications.lowText', { tier: x.name, title: e.title, n: fmtNumber(x.remaining) }), to: '/organizer/attendees' })
  }
  for (const o of orders.value.filter((o) => o.status === 'refund-requested' && list.value.some((e) => e.slug === o.eventSlug)))
    out.push({ id: `refund-${o.id}`, icon: RotateCcw, tone: 'bg-bad text-white', title: t('org.notifications.refundTitle'), text: t('org.notifications.refundText', { tier: o.tierName, id: o.id }), to: '/organizer/attendees' })
  if (list.value.some((e) => e.format !== 'in-person') && !org.value.lyklukLinked) out.push({ id: 'lykluk', icon: Link2Off, tone: 'bg-brand text-on-brand', title: t('org.notifications.streamTitle'), text: t('org.notifications.streamText'), to: '/organizer/stream' })
  for (const g of org.value.guests.slice(-3)) out.push({ id: `guest-${g.id}`, icon: UserPlus, tone: 'bg-ok text-white', title: t('org.notifications.guestTitle'), text: t('org.notifications.guestText', { name: g.name }), to: '/organizer/attendees?tab=guestlist' })
  return out.map(({ to, ...item }) => ({ ...item, read: read.value.includes(item.id), open: () => { mark([item.id]); void navigateTo(orgPath(to)) } }))
})
</script>

<template>
  <NotificationBell :extras="reminders" :all="orgPath('/organizer/notifications')" @read-all="mark(reminders.map((r) => r.id))" />
</template>
