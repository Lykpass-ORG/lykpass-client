<script setup lang="ts">
import { CheckCircle2, Radio, Send, RotateCcw, MessageCircle, Users } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
import type { Attendee, Order } from '~/types'

const { t } = useI18n()
const localePath = useLocalePath()
useHead(() => ({ title: `${t('tickets.title')} · Lykpass` }))
const route = useRoute()
const orders = useOrders()
const justBought = computed(() => String(route.query.new ?? ''))
const rows = computed(() => orders.value.map((o) => ({ o, e: getEvent(o.eventSlug)! })).filter((r) => r.e))

const joinFor = ref<string | null>(null)
type Dlg = { kind: 'transfer'; order: Order; who: Attendee } | { kind: 'refund'; order: Order }
const dlg = ref<Dlg | null>(null)
const to = reactive({ name: '', email: '' })
const toErr = ref('')
const joinState = (e: NonNullable<ReturnType<typeof getEvent>>, o: Order) => {
  if (!e.stream) return null
  if (o.status !== 'paid') return { ok: false, label: t('tickets.join.revoked') }
  if (e.status === 'cancelled') return { ok: false, label: t('tickets.join.cancelled') }
  const ended = new Date(e.endsAt).getTime() < Date.now()
  if (ended) {
    if (!e.stream.replayDays) return { ok: false, label: t('tickets.join.ended') }
    const left = Math.ceil((new Date(e.endsAt).getTime() + e.stream.replayDays * 86400000 - Date.now()) / 86400000)
    return left > 0 ? { ok: true, label: t('tickets.join.replay', { n: left }, left) } : { ok: false, label: t('tickets.join.replayClosed') }
  }
  if (e.status === 'live' || e.status === 'starting-soon') return { ok: true, label: t('tickets.join.live') }
  const mins = Math.round((+new Date(e.startsAt) - Date.now()) / 60000)
  return mins <= e.stream.joinOpensMinutesBefore ? { ok: true, label: t('tickets.join.live') } : { ok: false, label: t('tickets.join.opens', { n: e.stream.joinOpensMinutesBefore }) }
}
const openTransfer = (order: Order, who: Attendee) => { dlg.value = { kind: 'transfer', order, who }; to.name = ''; to.email = ''; toErr.value = '' }
const apply = () => {
  const d = dlg.value
  if (!d) return
  if (d.kind === 'refund') d.order.status = 'refund-requested'
  else {
    if (to.name.trim().split(/\s+/).length < 2 || !/^\S+@\S+\.\S+$/.test(to.email)) { toErr.value = t('tickets.transfer.errName'); return }
    if (d.order.attendees.some((a) => a.email.toLowerCase() === to.email.trim().toLowerCase())) { toErr.value = t('tickets.transfer.errDup'); return }
    d.who.name = to.name.trim(); d.who.email = to.email.trim()
  }
  dlg.value = null
}
const groups = (o: Order) => {
  const m = new Map<number, Attendee[]>()
  for (const a of o.attendees) m.set(a.group, [...(m.get(a.group) ?? []), a])
  return [...m.entries()]
}
const statusMap = computed<Record<Order['status'], { l: string; c: string }>>(() => ({
  paid: { l: t('tickets.status.paid'), c: 'bg-ok-tint text-ok' },
  'refund-requested': { l: t('tickets.status.refundRequested'), c: 'bg-warn-tint text-warn' },
  refunded: { l: t('tickets.status.refunded'), c: 'bg-line text-mute' },
}))
const inputCls = 'mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3.5 field-draw focus:outline-none'
</script>

<template>
  <div class="mx-auto max-w-[70rem] px-5 pt-10 sm:px-8">
    <h1 class="border-b-2 border-ink pb-4 font-display text-4xl font-semibold [overflow-wrap:anywhere] min-[380px]:text-5xl sm:text-6xl">{{ t('tickets.title') }}</h1>
    <div v-if="justBought" class="mt-6 flex items-center gap-3 rounded-card bg-ok-tint p-4 text-ok" role="status"><CheckCircle2 class="h-5 w-5 shrink-0" aria-hidden /> {{ t('tickets.paidNotice') }}</div>

    <div v-if="!rows.length" class="mx-auto mt-16 max-w-md text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h2 class="mt-4 font-display text-2xl font-semibold">{{ t('tickets.empty.title') }}</h2>
      <p class="mt-2 text-mute">{{ t('tickets.empty.body') }}</p>
      <UiAppButton :to="localePath('/events')" class="mt-6">{{ t('tickets.empty.cta') }}</UiAppButton>
    </div>

    <ul class="mt-8 space-y-6">
      <li v-for="{ o, e } in rows" :key="o.id" class="relative rounded-card bg-surface shadow-soft ring-1 ring-line md:grid md:grid-cols-[minmax(0,1fr)_15rem]">
        <div class="min-w-0 p-5 sm:p-8">
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="statusMap[o.status].c">{{ statusMap[o.status].l }}</span>
            <UiStatusBadge :status="shownStatus(e)" />
            <span v-if="o.groupSize > 1" class="inline-flex items-center gap-1 rounded-tag bg-night px-2.5 py-1 text-xs font-semibold text-white"><Users class="h-3 w-3" aria-hidden /> {{ t('tickets.groupPeople', { tier: o.tierName, n: o.groupSize }, o.groupSize) }}</span>
          </div>
          <NuxtLink :to="localePath(`/events/${e.slug}`)" class="mt-3 block font-display text-3xl font-semibold leading-none underline-offset-4 [overflow-wrap:anywhere] hover:underline sm:text-4xl">{{ e.title }}</NuxtLink>
          <p class="mt-2 text-mute">{{ fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }, e.timezone) }}, {{ fmtTime(e.startsAt, e.timezone) }} {{ zoneLabel(e.timezone, e.startsAt) }}</p>
          <p v-if="placeLabel(e)" class="text-mute">{{ placeLabel(e) }}</p>
          <p class="mt-3 flex items-center gap-2 text-sm font-medium" :aria-label="`${t('event.organizer.label')}: ${e.organizer.name}`"><UiOrgMark :src="e.organizer.logo" :name="e.organizer.name" class="h-6 w-6 rounded-md text-xs" /> <span aria-hidden="true">{{ e.organizer.name }}</span></p>
          <dl class="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm sm:grid-cols-3">
            <div class="min-w-0"><dt class="text-mute">{{ t('tickets.dl.ticket') }}</dt><dd class="mt-1 font-medium [overflow-wrap:anywhere]">{{ o.qty }} × {{ o.tierName }}</dd></div>
            <div class="min-w-0"><dt class="text-mute">{{ t('tickets.dl.bookedBy') }}</dt><dd class="mt-1 truncate font-medium">{{ o.buyer.name }}</dd></div>
            <div class="min-w-0 max-sm:col-span-2"><dt class="text-mute">{{ t('tickets.dl.paid') }}</dt><dd class="tabular mt-1 font-display text-2xl font-semibold leading-none">{{ naira(o.total, e.currency) }}</dd></div>
          </dl>

          <div class="mt-5 border-t border-line pt-4">
            <p class="text-sm font-medium">{{ t('tickets.attendees', o.attendees.length) }}</p>
            <div v-for="[g, list] in groups(o)" :key="g" class="mt-3">
              <p v-if="groups(o).length > 1 || o.groupSize > 1" class="mb-1 text-xs font-semibold text-brand-ink">{{ o.tierName }} {{ g }}</p>
              <ul class="divide-y divide-line">
                <li v-for="a in list" :key="a.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div class="min-w-0"><p class="truncate text-sm font-semibold">{{ a.name }} <span v-if="a.email === o.buyer.email" class="ml-1 rounded-tag bg-surface px-2 py-0.5 text-xs font-medium text-mute ring-1 ring-line">{{ t('tickets.you') }}</span></p><p class="truncate text-xs text-mute">{{ a.email }}</p><p class="meta">{{ a.code }}</p></div>
                  <button v-if="o.status === 'paid'" type="button" class="inline-flex shrink-0 items-center text-xs font-medium text-brand-ink underline-offset-4 hover:underline max-sm:min-h-10 max-sm:text-sm" @click="openTransfer(o, a)">{{ t('tickets.changeHolder') }}</button>
                </li>
              </ul>
            </div>
          </div>

          <div v-if="joinState(e, o)" class="on-ink mt-5 rounded-ctl bg-night p-4 text-white">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="min-w-0"><p class="flex items-center gap-2 font-semibold"><Radio class="h-4 w-4 shrink-0 text-brand" aria-hidden /> {{ t('tickets.online.title') }}</p><p class="text-xs text-mute-on-ink">{{ t('tickets.online.body') }}</p></div>
              <button type="button" class="rounded-ctl px-5 py-2.5 font-semibold transition-colors max-sm:w-full" :class="joinState(e, o)!.ok ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'cursor-not-allowed bg-white/10 text-white/60'" :disabled="!joinState(e, o)!.ok" @click="joinFor = o.id">{{ joinState(e, o)!.label }}</button>
            </div>
          </div>

          <div class="mt-5 flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:whitespace-normal">
            <UiAppButton variant="outline" :disabled="o.status !== 'paid'" @click="dlg = { kind: 'refund', order: o }"><RotateCcw class="h-4 w-4" aria-hidden /> {{ t('tickets.requestRefund') }}</UiAppButton>
            <UiAppButton variant="ghost" :to="localePath('/support')"><MessageCircle class="h-4 w-4" aria-hidden /> {{ t('tickets.askSupport') }}</UiAppButton>
          </div>
        </div>
        <!-- The stub: torn off along the perforation at the door. -->
        <div class="relative flex flex-col items-center justify-center gap-3 border-t-[1.5px] border-dashed border-line p-6 md:border-l-[1.5px] md:border-t-0">
          <span class="ticket-notch ticket-notch-l -top-[8px] md:hidden" aria-hidden="true" /><span class="ticket-notch ticket-notch-r -top-[8px] md:hidden" aria-hidden="true" />
          <span class="ticket-notch ticket-notch-t -left-[8px] hidden md:block" aria-hidden="true" /><span class="ticket-notch ticket-notch-b -left-[8px] hidden md:block" aria-hidden="true" />
          <div class="h-48 w-48 rounded-ctl bg-white p-2 ring-1 ring-line sm:h-40 sm:w-40" :class="o.status !== 'paid' ? 'opacity-30' : ''"><TicketQr :seed="o.attendees[0]!.code" /></div>
          <p class="max-w-full text-center text-sm font-medium [overflow-wrap:anywhere]">{{ o.attendees[0]!.name }}</p>
          <p class="meta">{{ o.attendees[0]!.code }}</p>
          <p class="text-center text-xs text-mute">{{ t('tickets.qrNote') }}</p>
        </div>
      </li>
    </ul>

    <JoinLiveSheet v-if="joinFor" :title="rows.find((r) => r.o.id === joinFor)?.e.title ?? ''" has-fallback @close="joinFor = null" />

    <div v-if="dlg" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="c-h" @click.self="dlg = null">
      <div class="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:rounded-panel sm:p-6">
        <template v-if="dlg.kind === 'transfer'">
          <h2 id="c-h" class="font-display text-2xl font-semibold">{{ t('tickets.transfer.title') }}</h2>
          <p class="mt-2 text-sm text-mute">{{ t('tickets.transfer.body', { name: dlg.who.name }) }}</p>
          <label for="trn" class="mt-4 block text-sm font-medium">{{ t('tickets.transfer.name') }}</label>
          <input id="trn" v-model="to.name" autocomplete="off" autocapitalize="words" enterkeyhint="next" :class="inputCls" />
          <label for="tre" class="mt-3 block text-sm font-medium">{{ t('tickets.transfer.email') }}</label>
          <input id="tre" v-model="to.email" type="email" inputmode="email" autocomplete="off" autocapitalize="off" :spellcheck="false" enterkeyhint="done" :class="inputCls" />
          <p v-if="toErr" class="mt-2 text-sm text-bad" role="alert">{{ toErr }}</p>
        </template>
        <template v-else>
          <h2 id="c-h" class="font-display text-2xl font-semibold">{{ t('tickets.refund.title') }}</h2>
          <p class="mt-2 text-sm text-mute">{{ t('tickets.refund.policy', { policy: getEvent(dlg.order.eventSlug)?.refundPolicy ?? '' }) }}</p>
          <p class="mt-3 rounded-card bg-tint p-3 text-sm">{{ t('tickets.refund.body', dlg.order.attendees.length) }}</p>
        </template>
        <div class="mt-6 flex gap-3">
          <UiAppButton variant="soft" block @click="dlg = null">{{ t('common.cancel') }}</UiAppButton>
          <UiAppButton block @click="apply">{{ dlg.kind === 'transfer' ? t('tickets.changeHolder') : t('tickets.refund.send') }}</UiAppButton>
        </div>
      </div>
    </div>
  </div>
</template>
