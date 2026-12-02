<script setup lang="ts">
import { ShieldAlert, AlertCircle, CalendarDays, CheckCircle2, ChevronRight, Info, ListChecks, Radio, Sparkles, Ticket, Users, Wallet, RotateCcw } from 'lucide-vue-next'
import type { Component } from 'vue'
definePageMeta({ layout: 'organizer' })
useHead({ title: 'Dashboard · Lykpass' })
const route = useRoute()
const org = useOrganizer()
const orders = useOrders()
const list = useOrgEvents()
const ready = ref(false)
onMounted(() => setTimeout(() => (ready.value = true), 280))
const selectedSlug = ref(String(route.query.published ?? '') || list.value[0]?.slug || '')
const sel = computed(() => list.value.find((e) => e.slug === selectedSlug.value) ?? list.value[0])
const isOver = (e: { status: string; endsAt: string }) => ['ended', 'cancelled'].includes(e.status) || new Date(e.endsAt) < new Date()
const pubEvent = computed(() => list.value.find((e) => e.slug === route.query.published))
const fc = computed(() => (sel.value ? forecastFor(sel.value) : null))
const att = computed(() => (sel.value && fc.value?.enough ? attendanceFor(sel.value, fc.value.finalMid) : null))

const now = new Date()
const hello = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'
const today = new Intl.DateTimeFormat('en-NG', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)

const totals = computed(() => {
  const sold = list.value.reduce((s, e) => s + soldOf(e), 0)
  const gross = list.value.reduce((s, e) => s + grossOf(e), 0)
  const group = list.value.reduce((s, e) => s + e.tiers.filter((t) => t.groupSize > 1).reduce((a, t) => a + (t.capacity - t.remaining), 0), 0)
  return { sold, gross, group, groupPct: sold ? Math.round((group / sold) * 100) : 0, guests: org.value.guests.length, upcoming: list.value.filter((e) => !isOver(e)).length }
})
const palette = ['var(--brand)', 'var(--sys-teal)', 'var(--sys-indigo)', 'var(--sys-green)', 'var(--sys-pink)', 'var(--sys-yellow)']
const bySales = computed(() => {
  const total = Math.max(1, totals.value.sold)
  return list.value.map((e, i) => ({ name: e.title, sold: soldOf(e), pct: (soldOf(e) / total) * 100, color: palette[i % palette.length]! })).sort((a, b) => b.sold - a.sold)
})
const tiers = computed(() => {
  const e = sel.value
  if (!e) return { parts: [] as { name: string; sold: number; pct: number; color: string; people: number; group: boolean }[], left: 0, total: 0 }
  const total = capacityOf(e)
  const parts = e.tiers.map((t, i) => ({ name: t.name, sold: t.capacity - t.remaining, pct: ((t.capacity - t.remaining) / Math.max(1, total)) * 100, color: palette[i % palette.length]!, people: (t.capacity - t.remaining) * t.groupSize, group: t.groupSize > 1 }))
  return { parts, total, left: total - parts.reduce((s, p) => s + p.sold, 0) }
})

interface Att { icon: Component; tone: string; text: string; to: string }
const attention = computed(() => {
  const out: Att[] = []
  const online = list.value.find((e) => e.format !== 'in-person' && !isOver(e))
  if (online && !org.value.lyklukLinked) out.push({ icon: Radio, tone: 'bg-brand', text: `Link Lykluk to schedule the stream for ${online.title}.`, to: '/organizer/stream' })
  const refunds = orders.value.filter((o) => o.status === 'refund-requested' && list.value.some((e) => e.slug === o.eventSlug)).length
  if (refunds) out.push({ icon: RotateCcw, tone: 'bg-[var(--sys-red)]', text: `${refunds} refund request${refunds === 1 ? '' : 's'} waiting. Admins decide, you're kept informed.`, to: '/organizer/attendees' })
  for (const e of list.value.filter((x) => !isOver(x))) {
    const low = e.tiers.find((t) => t.remaining > 0 && t.remaining / t.capacity <= 0.12)
    if (low) out.push({ icon: AlertCircle, tone: 'bg-[var(--sys-orange)]', text: `${low.name} for ${e.title} is nearly sold out: ${low.remaining} left.`, to: '/organizer/attendees' })
  }
  const noGuests = list.value.find((e) => !isOver(e) && !org.value.guests.some((g) => g.slug === e.slug))
  if (noGuests) out.push({ icon: ListChecks, tone: 'bg-[var(--sys-green)]', text: `${noGuests.title} has no guest list yet.`, to: '/organizer/attendees?tab=guestlist' })
  const promo = list.value.find((e) => !isOver(e))
  if (promo) out.push({ icon: Sparkles, tone: 'bg-[var(--sys-indigo)]', text: `Draft a campaign for ${promo.title}. You approve before anything is sent.`, to: '/organizer/marketing' })
  return out.slice(0, 4)
})
const pctOf = (e: (typeof list.value)[number]) => Math.round((soldOf(e) / Math.max(1, capacityOf(e))) * 100)
</script>

<template>
  <div class="dash">
    <template v-if="!ready">
      <div class="space-y-3" aria-busy="true" aria-label="Loading dashboard"><div class="skel h-4 w-40 rounded-md" /><div class="skel h-10 w-72 rounded-lg" /><div class="mt-6 grid gap-3 md:grid-cols-2"><div class="skel h-44 rounded-[20px]" /><div class="skel h-44 rounded-[20px]" /></div><div class="grid grid-cols-2 gap-3 lg:grid-cols-4"><div v-for="i in 4" :key="i" class="skel h-28 rounded-[20px]" /></div></div>
    </template>

    <template v-else-if="!list.length">
      <div class="mx-auto mt-10 max-w-md rounded-[28px] bg-grp p-10 text-center">
        <BrandBoron :size="84" class="mx-auto" grounded />
        <h2 class="mt-5 font-display text-3xl font-bold">Create your first event</h2>
        <p class="mt-2 text-mute">Describe it in a sentence. Boron drafts the page and you publish it yourself.</p>
        <UiAppButton to="/organizer/new" size="lg" class="mt-6">Create an event</UiAppButton>
      </div>
    </template>

    <template v-else>
      <header class="mb-8">
        <p class="text-[0.8rem] font-semibold uppercase tracking-wide text-mute">{{ today }}</p>
        <h2 class="mt-1 font-display text-[clamp(1.9rem,4vw,2.5rem)] font-bold leading-[1.05] tracking-tight">{{ hello }}, Blue Hour</h2>
        <p class="mt-1.5 text-mute">Here's how your events are doing. Figures are sample data in this prototype.</p>
      </header>
      <template v-if="route.query.published">
        <p v-if="pubEvent?.moderation?.state === 'in-review'" class="mb-6 flex items-start gap-3 rounded-2xl bg-warn-tint p-4 text-warn" role="status"><ShieldAlert class="mt-0.5 h-5 w-5 shrink-0" aria-hidden /><span><strong>{{ pubEvent.title }} is in review.</strong> A person checks flagged listings before they go live: {{ pubEvent.moderation.reasons.join('; ') }}. You can fix it from the event page and it goes back in the queue.</span></p>
        <p v-else class="mb-6 flex items-center gap-3 rounded-2xl bg-ok-tint p-4 text-ok" role="status"><CheckCircle2 class="h-5 w-5 shrink-0" aria-hidden /> Your event is published and live on the attendee site. <NuxtLink :to="`/events/${route.query.published}`" class="font-semibold underline">View it</NuxtLink></p>
      </template>

      <section aria-label="Summary" class="space-y-3">
        <div :data-tone="'brand'" class="dash-in rounded-[20px] bg-grp p-5 text-ink [container-type:inline-size] sm:p-6">
          <div class="flex items-center gap-2 text-[0.82rem] font-semibold" style="color: var(--tone)"><Wallet class="h-[1.05rem] w-[1.05rem]" :stroke-width="2.1" aria-hidden /> Gross ticket sales</div>
          <p class="tabular mt-2.5 font-display font-bold leading-[1.02] tracking-tight" :style="{ '--chars': naira(totals.gross).length, fontSize: 'min(3.6rem, calc(100cqw / var(--chars) * 1.6))' }">{{ naira(totals.gross) }}</p>
          <p class="mt-1.5 text-[0.9rem] text-mute">{{ totals.sold }} tickets across {{ list.length }} {{ list.length === 1 ? 'event' : 'events' }}, before payment provider fees</p>
          <div class="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full bg-sep" role="img" :aria-label="`Tickets by event: ${bySales.map((b) => `${b.name} ${b.sold}`).join(', ')}`"><div v-for="b in bySales" :key="b.name" class="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-1000 ease-expo" :style="{ width: b.pct + '%', background: b.color }" /></div>
          <ul class="mt-4 grid gap-x-8 gap-y-2.5 text-[0.9rem] sm:grid-cols-2">
            <li v-for="b in bySales" :key="b.name" class="flex min-w-0 items-center gap-2.5"><span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ background: b.color }" /><span class="min-w-0 flex-1 truncate text-mute">{{ b.name }}</span><span class="tabular font-semibold">{{ b.sold }}</span><span class="tabular w-10 text-right text-mute">{{ Math.round(b.pct) }}%</span></li>
          </ul>
        </div>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <OrgStatTile :icon="CalendarDays" tone="blue" label="Upcoming events" :value="String(totals.upcoming)" footnote="On the attendee site" :delay="60" />
          <OrgStatTile :icon="Ticket" tone="teal" label="Tickets sold" :value="String(totals.sold)" footnote="Paid, across events" :delay="110" />
          <OrgStatTile :icon="Users" tone="indigo" label="Group tickets" :value="`${totals.groupPct}%`" :footnote="`${totals.group} duo, trio, table…`" :delay="160" to="/organizer/attendees" />
          <OrgStatTile :icon="ListChecks" tone="green" label="On guest lists" :value="String(totals.guests)" footnote="Free entry, own codes" :delay="210" to="/organizer/attendees?tab=guestlist" />
        </div>
      </section>

      <section v-if="attention.length" class="mt-10" aria-labelledby="att-h">
        <div class="mb-3 flex items-baseline justify-between px-0.5"><h2 id="att-h" class="font-display text-[1.3rem] font-bold tracking-tight">Needs your attention</h2></div>
        <ul class="overflow-hidden rounded-[20px] bg-grp">
          <li v-for="(a, i) in attention" :key="a.text" :class="i ? 'border-t border-sep' : ''">
            <NuxtLink :to="a.to" class="group flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-tint/70">
              <span class="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] text-white" :class="a.tone"><component :is="a.icon" class="h-[1.05rem] w-[1.05rem]" aria-hidden /></span>
              <span class="min-w-0 flex-1 text-[0.93rem]">{{ a.text }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute transition-transform group-hover:translate-x-0.5" aria-hidden />
            </NuxtLink>
          </li>
        </ul>
      </section>

      <section class="mt-10" aria-labelledby="ev-h">
        <div class="mb-3 flex items-baseline justify-between px-0.5"><h2 id="ev-h" class="font-display text-[1.3rem] font-bold tracking-tight">Your events</h2><NuxtLink to="/organizer/new" class="inline-flex items-center text-sm font-medium text-brand-ink hover:opacity-70">Create event<ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink></div>
        <ul class="overflow-hidden rounded-[20px] bg-grp">
          <li v-for="(e, i) in list" :key="e.id" :class="i ? 'border-t border-sep' : ''">
            <button type="button" class="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors" :class="sel?.id === e.id ? 'bg-tint-2/60' : 'hover:bg-tint/70'" :aria-pressed="sel?.id === e.id" @click="selectedSlug = e.slug">
              <img :src="e.image" alt="" class="h-12 w-12 shrink-0 rounded-xl object-cover" />
              <span class="min-w-0 flex-1"><span class="block truncate font-semibold">{{ e.title }}</span><span class="block truncate text-sm text-mute">{{ fmtDate(e.startsAt) }} · {{ e.city }} · {{ soldOf(e) }} of {{ capacityOf(e) }} sold</span></span>
              <span v-if="e.moderation && e.moderation.state !== 'clear'" class="hidden rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex" :class="e.moderation.state === 'in-review' ? 'bg-warn-tint text-warn' : 'bg-bad-tint text-bad'">{{ e.moderation.state === 'in-review' ? 'Under review' : 'Rejected' }}</span>
              <UiStatusBadge v-else class="hidden sm:inline-flex" :status="isOver(e) && e.status === 'scheduled' ? 'ended' : e.status" />
              <span class="relative grid shrink-0 place-items-center"><OrgRing :pct="pctOf(e)" :size="42" :stroke="4.5" /><span class="tabular absolute text-[0.68rem] font-bold">{{ pctOf(e) }}%</span></span>
            </button>
          </li>
        </ul>
      </section>

      <div v-if="sel" class="mt-10 flex flex-wrap items-center justify-between gap-3"><h2 class="font-display text-[1.3rem] font-bold tracking-tight">{{ sel.title }}</h2><NuxtLink :to="`/organizer/events/${sel.slug}`" class="inline-flex items-center gap-1.5 rounded-full bg-grp px-4 py-2 text-sm font-semibold hover:bg-tint-2">Manage event <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink></div>
      <section v-if="sel" class="mt-3 grid gap-3 xl:grid-cols-2" aria-label="Selected event">
        <div class="rounded-[20px] bg-grp p-5 sm:p-6">
          <h2 class="font-display text-[1.15rem] font-bold">Sales by tier</h2><p class="text-sm text-mute">{{ sel.title }}</p>
          <div class="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-sep" role="img" :aria-label="`Tier split: ${tiers.parts.map((p) => `${p.name} ${p.sold}`).join(', ')}`"><div v-for="p in tiers.parts" :key="p.name" class="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-1000 ease-expo" :style="{ width: p.pct + '%', background: p.color }" /></div>
          <ul class="mt-4 space-y-2.5 text-[0.9rem]">
            <li v-for="p in tiers.parts" :key="p.name" class="flex items-center gap-2.5"><span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ background: p.color }" /><span class="min-w-0 flex-1 truncate">{{ p.name }}<span v-if="p.group" class="text-mute"> · {{ p.people }} people</span></span><span class="tabular font-semibold">{{ p.sold }}</span></li>
            <li class="flex items-center gap-2.5"><span class="h-2.5 w-2.5 shrink-0 rounded-full bg-sep" /><span class="flex-1 text-mute">Still available</span><span class="tabular text-mute">{{ tiers.left }}</span></li>
          </ul>
        </div>
        <div class="rounded-[20px] bg-grp p-5 sm:p-6">
          <div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-display text-[1.15rem] font-bold">{{ isOver(sel) ? 'Final sales' : 'Sales forecast' }}</h2><p class="text-sm text-mute">{{ sel.title }}</p></div><UiAiLabel v-if="!isOver(sel)" text="Estimate" /></div>
          <div v-if="isOver(sel)" class="mt-4 rounded-2xl bg-surface p-4 text-sm"><p class="font-semibold">{{ sel.status === 'cancelled' ? 'This event was cancelled.' : 'This event has ended.' }}</p><p class="mt-1 text-mute">{{ soldOf(sel) }} of {{ capacityOf(sel) }} tickets sold, {{ naira(grossOf(sel)) }} gross. Forecasts only run for upcoming events.</p></div>
          <template v-else-if="fc?.enough"><p class="mt-3 text-[0.93rem]">Expected <strong class="tabular">{{ fc.finalLo }} to {{ fc.finalHi }}</strong> tickets by the event. Confidence: <strong>{{ fc.confidence }}</strong>.</p><div class="mt-3"><ForecastChart :f="fc" /></div></template>
          <div v-else-if="fc" class="mt-4 flex gap-3 rounded-2xl bg-warn-tint p-4 text-warn"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><div><p class="font-semibold">Insufficient data</p><p class="text-sm">{{ fc.reason }} {{ fc.sold }} sold so far.</p></div></div>
        </div>
        <div v-if="!isOver(sel)" class="rounded-[20px] bg-grp p-5 sm:p-6 xl:col-span-2">
          <div class="flex items-center justify-between gap-2"><h2 class="font-display text-[1.15rem] font-bold">Attendance prediction</h2><UiAiLabel text="Estimate" /></div>
          <div v-if="att" class="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2"><p class="tabular font-display text-5xl font-bold">{{ att.lo }}–{{ att.hi }}%</p><p class="max-w-md pb-1 text-sm text-mute">expected show-up, about {{ att.people }} people through the door. Plan around {{ att.scanners }} scanner{{ att.scanners === 1 ? '' : 's' }} for check-in.</p></div>
          <p v-else class="mt-3 text-sm text-mute">Available once the sales forecast has enough data.</p>
        </div>
      </section>
    </template>
  </div>
</template>
