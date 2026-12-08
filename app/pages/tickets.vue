<script setup lang="ts">
import { CheckCircle2, Radio, Send, RotateCcw, MessageCircle, Users } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
import type { Attendee, Order } from '~/types'

useHead({ title: 'My tickets · Lykpass' })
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
  if (o.status !== 'paid') return { ok: false, label: 'Access revoked' }
  if (e.status === 'cancelled') return { ok: false, label: 'Event cancelled' }
  const ended = new Date(e.endsAt).getTime() < Date.now()
  if (ended) {
    if (!e.stream.replayDays) return { ok: false, label: 'Event ended' }
    const left = Math.ceil((new Date(e.endsAt).getTime() + e.stream.replayDays * 86400000 - Date.now()) / 86400000)
    return left > 0 ? { ok: true, label: `Watch replay · ${left} day${left === 1 ? '' : 's'} left` } : { ok: false, label: 'Replay window closed' }
  }
  if (e.status === 'live' || e.status === 'starting-soon') return { ok: true, label: 'Join live' }
  const mins = Math.round((+new Date(e.startsAt) - Date.now()) / 60000)
  return mins <= e.stream.joinOpensMinutesBefore ? { ok: true, label: 'Join live' } : { ok: false, label: `Opens ${e.stream.joinOpensMinutesBefore} min before start` }
}
const openTransfer = (order: Order, who: Attendee) => { dlg.value = { kind: 'transfer', order, who }; to.name = ''; to.email = ''; toErr.value = '' }
const apply = () => {
  const d = dlg.value
  if (!d) return
  if (d.kind === 'refund') d.order.status = 'refund-requested'
  else {
    if (to.name.trim().split(/\s+/).length < 2 || !/^\S+@\S+\.\S+$/.test(to.email)) { toErr.value = "Enter the new holder's full name and a valid email."; return }
    if (d.order.attendees.some((a) => a.email.toLowerCase() === to.email.trim().toLowerCase())) { toErr.value = 'That email already has a ticket on this order.'; return }
    d.who.name = to.name.trim(); d.who.email = to.email.trim()
  }
  dlg.value = null
}
const groups = (o: Order) => {
  const m = new Map<number, Attendee[]>()
  for (const a of o.attendees) m.set(a.group, [...(m.get(a.group) ?? []), a])
  return [...m.entries()]
}
const statusMap: Record<Order['status'], { l: string; c: string }> = {
  paid: { l: 'Valid', c: 'bg-ok-tint text-ok' },
  'refund-requested': { l: 'Refund requested', c: 'bg-warn-tint text-warn' },
  refunded: { l: 'Refunded', c: 'bg-line text-mute' },
}
const inputCls = 'mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3.5 focus:border-brand focus:outline-none'
</script>

<template>
  <div class="mx-auto max-w-[70rem] px-5 pt-10 sm:px-8">
    <h1 class="font-display text-4xl font-extrabold">My tickets</h1>
    <div v-if="justBought" class="mt-6 flex items-center gap-3 rounded-2xl bg-ok-tint p-4 text-ok" role="status"><CheckCircle2 class="h-5 w-5 shrink-0" aria-hidden /> Payment confirmed. Every attendee has been emailed their own ticket.</div>

    <div v-if="!rows.length" class="mx-auto mt-10 max-w-md rounded-[var(--radius-panel)] bg-tint p-10 text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h2 class="mt-4 font-display text-2xl font-bold">No tickets yet</h2>
      <p class="mt-2 text-mute">When you book an event, your tickets and Join live button appear here.</p>
      <UiAppButton to="/events" class="mt-6">Find an event</UiAppButton>
    </div>

    <ul class="mt-8 space-y-6">
      <li v-for="{ o, e } in rows" :key="o.id" class="overflow-hidden rounded-[var(--radius-panel)] bg-surface shadow-soft ring-1 ring-line md:grid md:grid-cols-[1fr_15rem]">
        <div class="p-6 sm:p-8">
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="statusMap[o.status].c">{{ statusMap[o.status].l }}</span>
            <UiStatusBadge :status="e.status" />
            <span v-if="o.groupSize > 1" class="inline-flex items-center gap-1 rounded-full bg-night px-2.5 py-1 text-xs font-semibold text-white"><Users class="h-3 w-3" aria-hidden /> {{ o.tierName }} · {{ o.groupSize }} people</span>
          </div>
          <NuxtLink :to="`/events/${e.slug}`" class="mt-3 block font-display text-2xl font-bold hover:text-brand-ink">{{ e.title }}</NuxtLink>
          <p class="mt-1 text-mute">{{ fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }) }} · {{ fmtTime(e.startsAt) }}</p>
          <p class="text-mute">{{ e.venue }}, {{ e.city }}</p>
          <dl class="mt-5 grid grid-cols-3 gap-4 text-sm">
            <div><dt class="text-mute">Ticket</dt><dd class="font-semibold">{{ o.qty }} × {{ o.tierName }}</dd></div>
            <div><dt class="text-mute">Booked by</dt><dd class="truncate font-semibold">{{ o.buyer.name }}</dd></div>
            <div><dt class="text-mute">Paid</dt><dd class="tabular font-semibold">{{ naira(o.total) }}</dd></div>
          </dl>

          <div class="mt-5 rounded-2xl bg-tint p-4">
            <p class="text-sm font-semibold">{{ o.attendees.length }} {{ o.attendees.length === 1 ? 'attendee' : 'attendees' }}</p>
            <div v-for="[g, list] in groups(o)" :key="g" class="mt-3">
              <p v-if="groups(o).length > 1 || o.groupSize > 1" class="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-ink">{{ o.tierName }} {{ g }}</p>
              <ul class="divide-y divide-line">
                <li v-for="a in list" :key="a.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div class="min-w-0"><p class="truncate text-sm font-semibold">{{ a.name }} <span v-if="a.email === o.buyer.email" class="ml-1 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-mute ring-1 ring-line">You</span></p><p class="truncate text-xs text-mute">{{ a.email }} · {{ a.code }}</p></div>
                  <button v-if="o.status === 'paid'" type="button" class="shrink-0 text-xs font-semibold text-brand-ink hover:underline" @click="openTransfer(o, a)">Change holder</button>
                </li>
              </ul>
            </div>
          </div>

          <div v-if="joinState(e, o)" class="mt-5 rounded-2xl bg-night p-4 text-white">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div><p class="flex items-center gap-2 font-semibold"><Radio class="h-4 w-4 text-brand" aria-hidden /> Online access</p><p class="text-xs text-mute-on-ink">Each attendee joins from their own emailed ticket. One active stream per ticket.</p></div>
              <button type="button" class="rounded-full px-5 py-2.5 font-semibold transition-colors" :class="joinState(e, o)!.ok ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'cursor-not-allowed bg-white/10 text-white/60'" :disabled="!joinState(e, o)!.ok" @click="joinFor = o.id">{{ joinState(e, o)!.label }}</button>
            </div>
          </div>

          <div class="mt-5 flex flex-wrap gap-2">
            <UiAppButton variant="outline" :disabled="o.status !== 'paid'" @click="dlg = { kind: 'refund', order: o }"><RotateCcw class="h-4 w-4" aria-hidden /> Request refund</UiAppButton>
            <UiAppButton variant="ghost" to="/support"><MessageCircle class="h-4 w-4" aria-hidden /> Ask support</UiAppButton>
          </div>
        </div>
        <div class="flex flex-col items-center justify-center gap-3 border-t border-dashed border-line bg-tint p-6 md:border-l md:border-t-0">
          <div class="h-40 w-40 rounded-2xl bg-white p-2 ring-1 ring-line" :class="o.status !== 'paid' ? 'opacity-30' : ''"><TicketQr :seed="o.attendees[0]!.code" /></div>
          <p class="text-center text-sm font-semibold">{{ o.attendees[0]!.name }}</p>
          <p class="tabular text-xs font-semibold tracking-wider text-mute">{{ o.attendees[0]!.code }}</p>
          <p class="text-center text-xs text-mute">Sample code in this prototype. Guests have their own.</p>
        </div>
      </li>
    </ul>

    <JoinLiveSheet v-if="joinFor" :title="rows.find((r) => r.o.id === joinFor)?.e.title ?? ''" has-fallback @close="joinFor = null" />

    <div v-if="dlg" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="c-h" @click.self="dlg = null">
      <div class="w-full max-w-md rounded-t-[2rem] bg-surface p-6 shadow-lift sm:rounded-[2rem]">
        <template v-if="dlg.kind === 'transfer'">
          <h2 id="c-h" class="font-display text-2xl font-bold">Change who holds this ticket</h2>
          <p class="mt-2 text-sm text-mute">{{ dlg.who.name }}'s access, including Join live, stops. The new holder gets their own ticket by email.</p>
          <label for="trn" class="mt-4 block text-sm font-semibold">New holder's full name</label>
          <input id="trn" v-model="to.name" :class="inputCls" />
          <label for="tre" class="mt-3 block text-sm font-semibold">Their email</label>
          <input id="tre" v-model="to.email" type="email" :class="inputCls" />
          <p v-if="toErr" class="mt-2 text-sm text-bad" role="alert">{{ toErr }}</p>
        </template>
        <template v-else>
          <h2 id="c-h" class="font-display text-2xl font-bold">Request a refund?</h2>
          <p class="mt-2 text-sm text-mute">Policy: {{ getEvent(dlg.order.eventSlug)?.refundPolicy }}</p>
          <p class="mt-3 rounded-2xl bg-tint p-3 text-sm">This refunds the whole order ({{ dlg.order.attendees.length }} {{ dlg.order.attendees.length === 1 ? 'ticket' : 'tickets' }}). It sends a request. An admin decides, and refunds go through the payment provider. Access stays valid until it's approved.</p>
        </template>
        <div class="mt-6 flex gap-3">
          <UiAppButton variant="soft" block @click="dlg = null">Cancel</UiAppButton>
          <UiAppButton block @click="apply">{{ dlg.kind === 'transfer' ? 'Change holder' : 'Send request' }}</UiAppButton>
        </div>
      </div>
    </div>
  </div>
</template>
