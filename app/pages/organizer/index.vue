<script setup lang="ts">
import { ShieldAlert, AlertCircle, CalendarDays, CheckCircle2, ChevronRight, Info, ListChecks, Radio, Sparkles, Ticket, Users, Wallet, RotateCcw } from 'lucide-vue-next'
import type { Component } from 'vue'
import { moderationText } from '~/composables/useEventOps'
import { confidenceLabel } from '~/composables/useForecast'
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
const localePath = useLocalePath()
useHead(() => ({ title: `${t('org.nav.dashboard')} · Lykpass` }))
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
const auth = useAuth()
const helloName = computed(() => auth.state.value.organizer?.display_name || auth.state.value.user?.full_name?.split(' ')[0] || 'Lykpass')
const hello = computed(() => t(`org.dashboard.greeting.${now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'}`, { name: helloName.value }))
const today = computed(() => fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' }))

const totals = computed(() => {
  const sold = list.value.reduce((s, e) => s + soldOf(e), 0)
  const gross = list.value.reduce((s, e) => s + grossOf(e), 0)
  const group = list.value.reduce((s, e) => s + e.tiers.filter((t) => t.groupSize > 1).reduce((a, t) => a + (t.capacity - t.remaining), 0), 0)
  return { sold, gross, group, groupPct: sold ? Math.round((group / sold) * 100) : 0, guests: org.value.guests.length, upcoming: list.value.filter((e) => !isOver(e)).length }
})
const palette = ['var(--brand)', 'color-mix(in srgb, var(--ink) 82%, transparent)', 'color-mix(in srgb, var(--ink) 58%, transparent)', 'color-mix(in srgb, var(--ink) 40%, transparent)', 'color-mix(in srgb, var(--ink) 26%, transparent)', 'color-mix(in srgb, var(--ink) 16%, transparent)']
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
  if (online && !org.value.lyklukLinked) out.push({ icon: Radio, tone: 'text-brand-ink', text: t('org.dashboard.att.stream', { title: online.title }), to: '/organizer/stream' })
  const refunds = orders.value.filter((o) => o.status === 'refund-requested' && list.value.some((e) => e.slug === o.eventSlug)).length
  if (refunds) out.push({ icon: RotateCcw, tone: 'text-bad', text: t('org.dashboard.att.refunds', { n: refunds }, refunds), to: '/organizer/attendees' })
  for (const e of list.value.filter((x) => !isOver(x))) {
    const low = e.tiers.find((t) => t.remaining > 0 && t.remaining / t.capacity <= 0.12)
    if (low) out.push({ icon: AlertCircle, tone: 'text-warn', text: t('org.dashboard.att.low', { tier: low.name, title: e.title, n: low.remaining }, low.remaining), to: '/organizer/attendees' })
  }
  const noGuests = list.value.find((e) => !isOver(e) && !org.value.guests.some((g) => g.slug === e.slug))
  if (noGuests) out.push({ icon: ListChecks, tone: 'text-mute', text: t('org.dashboard.att.noGuests', { title: noGuests.title }), to: '/organizer/attendees?tab=guestlist' })
  const promo = list.value.find((e) => !isOver(e))
  if (promo) out.push({ icon: Sparkles, tone: 'text-mute', text: t('org.dashboard.att.promo', { title: promo.title }), to: '/organizer/marketing' })
  return out.slice(0, 4)
})
const pctOf = (e: (typeof list.value)[number]) => Math.round((soldOf(e) / Math.max(1, capacityOf(e))) * 100)
</script>

<template>
  <div class="dash">
    <template v-if="!ready">
      <div class="space-y-3" aria-busy="true" :aria-label="t('org.dashboard.loading')"><div class="skel h-4 w-40 rounded-md" /><div class="skel h-10 w-72 rounded-lg" /><div class="mt-6 grid gap-3 md:grid-cols-2"><div class="skel h-44 rounded-panel" /><div class="skel h-44 rounded-panel" /></div><div class="grid grid-cols-2 gap-3 lg:grid-cols-4"><div v-for="i in 4" :key="i" class="skel h-28 rounded-panel" /></div></div>
    </template>

    <template v-else-if="!list.length">
      <div class="mx-auto mt-10 max-w-md py-6 text-center">
        <BrandBoris :size="84" class="mx-auto" grounded />
        <h2 class="mt-5 font-display text-3xl font-semibold">{{ t('org.dashboard.empty.title') }}</h2>
        <p class="mt-2 text-mute">{{ t('org.dashboard.empty.text') }}</p>
        <UiAppButton :to="localePath('/organizer/new')" size="lg" class="mt-6">{{ t('org.palette.createEvent') }}</UiAppButton>
      </div>
    </template>

    <template v-else>
      <header class="mb-8">
        <h2 class="font-display text-5xl font-semibold leading-none sm:text-6xl">{{ today }}</h2>
        <p class="mt-3 text-mute"><span class="font-medium text-ink">{{ hello }}</span> {{ t('org.dashboard.intro') }}</p>
      </header>
      <template v-if="route.query.published">
        <p v-if="pubEvent?.moderation?.state === 'in-review'" class="mb-6 flex items-start gap-3 rounded-card bg-warn-tint p-4 text-warn" role="status"><ShieldAlert class="mt-0.5 h-5 w-5 shrink-0" aria-hidden /><i18n-t keypath="org.dashboard.inReview" tag="span" scope="global"><template #title><strong>{{ t('org.dashboard.inReviewTitle', { title: pubEvent.title }) }}</strong></template><template #reasons>{{ pubEvent.moderation.reasons.map((r) => moderationText(r)).join('; ') }}</template></i18n-t></p>
        <p v-else class="mb-6 flex items-center gap-3 rounded-card bg-ok-tint p-4 text-ok" role="status"><CheckCircle2 class="h-5 w-5 shrink-0" aria-hidden /> {{ t('org.dashboard.published') }} <NuxtLink :to="localePath(`/events/${route.query.published}`)" class="font-semibold underline">{{ t('org.dashboard.viewIt') }}</NuxtLink></p>
      </template>

      <section :aria-label="t('org.dashboard.summary')" class="space-y-3">
        <div class="dash-in rounded-card bg-surface p-5 text-ink ring-1 ring-sep [container-type:inline-size] sm:p-6">
          <div class="flex items-center gap-2 text-[0.82rem] text-mute"><Wallet class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ t('org.dashboard.gross') }}</div>
          <p class="tabular mt-3 font-display font-semibold leading-none" :style="{ '--chars': naira(totals.gross).length, fontSize: 'min(5.5rem, calc(100cqw / var(--chars) * 2.2))' }">{{ naira(totals.gross) }}</p>
          <p class="mt-1.5 text-[0.9rem] text-mute">{{ t('org.dashboard.grossNote', { tickets: t('org.count.tickets', { n: fmtNumber(totals.sold) }, totals.sold), events: t('org.count.events', { n: fmtNumber(list.length) }, list.length) }) }}</p>
          <div class="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-tag bg-sep" role="img" :aria-label="t('org.dashboard.byEvent', { list: bySales.map((b) => `${b.name} ${b.sold}`).join(', ') })"><div v-for="b in bySales" :key="b.name" class="h-full" :style="{ width: b.pct + '%', background: b.color }" /></div>
          <ul class="mt-4 grid gap-x-8 gap-y-2.5 text-[0.9rem] sm:grid-cols-2">
            <li v-for="b in bySales" :key="b.name" class="flex min-w-0 items-center gap-2.5"><span class="h-2.5 w-2.5 shrink-0 rounded-[2px]" :style="{ background: b.color }" /><span class="min-w-0 flex-1 truncate text-mute">{{ b.name }}</span><span class="tabular font-semibold">{{ fmtNumber(b.sold) }}</span><span class="tabular w-10 text-right text-mute">{{ Math.round(b.pct) }}%</span></li>
          </ul>
        </div>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <OrgStatTile :icon="CalendarDays" tone="blue" :label="t('org.dashboard.tiles.upcoming')" :value="fmtNumber(totals.upcoming)" :footnote="t('org.dashboard.tiles.upcomingNote')" :delay="60" />
          <OrgStatTile :icon="Ticket" tone="teal" :label="t('org.dashboard.tiles.sold')" :value="fmtNumber(totals.sold)" :footnote="t('org.dashboard.tiles.soldNote')" :delay="110" />
          <OrgStatTile :icon="Users" tone="indigo" :label="t('org.dashboard.tiles.group')" :value="`${totals.groupPct}%`" :footnote="t('org.dashboard.tiles.groupNote', { n: fmtNumber(totals.group) })" :delay="160" :to="localePath('/organizer/attendees')" />
          <OrgStatTile :icon="ListChecks" tone="green" :label="t('org.dashboard.tiles.guests')" :value="fmtNumber(totals.guests)" :footnote="t('org.dashboard.tiles.guestsNote')" :delay="210" :to="localePath('/organizer/attendees?tab=guestlist')" />
        </div>
      </section>

      <section v-if="attention.length" class="mt-10" aria-labelledby="att-h">
        <div class="mb-3 flex items-baseline justify-between px-0.5"><h2 id="att-h" class="font-display text-3xl font-semibold">{{ t('org.dashboard.attention') }}</h2></div>
        <ul class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(a, i) in attention" :key="a.text" :class="i ? 'border-t border-sep' : ''">
            <NuxtLink :to="localePath(a.to)" class="group flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-tint/70">
              <component :is="a.icon" class="h-[1.125rem] w-[1.125rem] shrink-0" :class="a.tone" :stroke-width="1.5" aria-hidden />
              <span class="min-w-0 flex-1 text-[0.93rem]">{{ a.text }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
            </NuxtLink>
          </li>
        </ul>
      </section>

      <section class="mt-10" aria-labelledby="ev-h">
        <div class="mb-3 flex items-baseline justify-between px-0.5"><h2 id="ev-h" class="font-display text-3xl font-semibold">{{ t('org.dashboard.yourEvents') }}</h2><NuxtLink :to="localePath('/organizer/new')" class="inline-flex items-center gap-1 text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('org.nav.createEvent') }}</NuxtLink></div>
        <ul class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(e, i) in list" :key="e.id" :class="i ? 'border-t border-sep' : ''">
            <button type="button" class="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors" :class="sel?.id === e.id ? 'bg-tint-2/60' : 'hover:bg-tint/70'" :aria-pressed="sel?.id === e.id" @click="selectedSlug = e.slug">
              <img :src="e.image" alt="" class="h-12 w-12 shrink-0 rounded-tag object-cover" />
              <!-- On phones the status sits under the event's details, so the title keeps the row's width. -->
              <span class="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-4">
                <span class="w-full min-w-0 sm:flex-1"><span class="block truncate font-medium">{{ e.title }}</span><span class="block truncate text-sm text-mute">{{ fmtDate(e.startsAt) }} · {{ e.city }} · {{ t('org.dashboard.soldOf', { sold: fmtNumber(soldOf(e)), total: fmtNumber(capacityOf(e)) }) }}</span></span>
                <span v-if="e.moderation && e.moderation.state !== 'clear'" class="inline-flex shrink-0 rounded-tag px-2.5 py-1 text-xs font-semibold" :class="e.moderation.state === 'in-review' ? 'bg-warn-tint text-warn' : 'bg-bad-tint text-bad'">{{ e.moderation.state === 'in-review' ? t('org.dashboard.underReview') : t('org.dashboard.rejected') }}</span>
                <UiStatusBadge v-else class="shrink-0" :status="isOver(e) && e.status === 'scheduled' ? 'ended' : e.status" />
              </span>
              <span class="relative grid shrink-0 place-items-center"><OrgRing :pct="pctOf(e)" :size="42" :stroke="4.5" /><span class="tabular absolute text-[0.68rem] font-semibold">{{ pctOf(e) }}%</span></span>
            </button>
          </li>
        </ul>
      </section>

      <div v-if="sel" class="mt-10 flex flex-wrap items-center justify-between gap-3"><h2 class="font-display text-3xl font-semibold">{{ sel.title }}</h2><NuxtLink :to="localePath(`/organizer/events/${sel.slug}`)" class="inline-flex items-center gap-1.5 rounded-ctl bg-grp px-4 py-2 text-sm font-semibold hover:bg-tint-2">{{ t('org.nav.manageEvent') }} <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink></div>
      <section v-if="sel" class="mt-3 grid gap-3 xl:grid-cols-2" :aria-label="t('org.dashboard.selected')">
        <div class="rounded-card bg-surface p-5 ring-1 ring-sep sm:p-6">
          <h2 class="font-display text-2xl font-semibold">{{ t('org.dashboard.byTier') }}</h2><p class="text-sm text-mute">{{ sel.title }}</p>
          <div class="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-tag bg-sep" role="img" :aria-label="t('org.dashboard.tierSplit', { list: tiers.parts.map((p) => `${p.name} ${p.sold}`).join(', ') })"><div v-for="p in tiers.parts" :key="p.name" class="h-full" :style="{ width: p.pct + '%', background: p.color }" /></div>
          <ul class="mt-4 space-y-2.5 text-[0.9rem]">
            <li v-for="p in tiers.parts" :key="p.name" class="flex items-center gap-2.5"><span class="h-2.5 w-2.5 shrink-0 rounded-[2px]" :style="{ background: p.color }" /><span class="min-w-0 flex-1 truncate">{{ p.name }}<span v-if="p.group" class="text-mute"> · {{ t('org.count.people', { n: fmtNumber(p.people) }, p.people) }}</span></span><span class="tabular font-semibold">{{ fmtNumber(p.sold) }}</span></li>
            <li class="flex items-center gap-2.5"><span class="h-2.5 w-2.5 shrink-0 rounded-full bg-sep" /><span class="flex-1 text-mute">{{ t('org.dashboard.stillAvailable') }}</span><span class="tabular text-mute">{{ fmtNumber(tiers.left) }}</span></li>
          </ul>
        </div>
        <div class="rounded-card bg-surface p-5 ring-1 ring-sep sm:p-6">
          <div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-display text-2xl font-semibold">{{ isOver(sel) ? t('org.dashboard.finalSales') : t('org.dashboard.forecast') }}</h2><p class="text-sm text-mute">{{ sel.title }}</p></div><UiAiLabel v-if="!isOver(sel)" :text="t('org.dashboard.estimate')" /></div>
          <div v-if="isOver(sel)" class="mt-4 border-t border-sep pt-4 text-sm"><p class="font-semibold">{{ sel.status === 'cancelled' ? t('org.ops.block.cancelled') : t('org.ops.block.ended') }}</p><p class="mt-1 text-mute">{{ t('org.dashboard.overText', { sold: fmtNumber(soldOf(sel)), total: fmtNumber(capacityOf(sel)), gross: naira(grossOf(sel)) }) }}</p></div>
          <template v-else-if="fc?.enough"><i18n-t keypath="org.dashboard.expected" tag="p" scope="global" class="mt-3 text-[0.93rem]"><template #range><strong class="tabular">{{ t('org.dashboard.range', { lo: fmtNumber(fc.finalLo), hi: fmtNumber(fc.finalHi) }) }}</strong></template><template #confidence><strong>{{ confidenceLabel(fc.confidence) }}</strong></template></i18n-t><div class="mt-3"><ForecastChart :f="fc" /></div></template>
          <div v-else-if="fc" class="mt-4 flex gap-3 rounded-card bg-warn-tint p-4 text-warn"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><div><p class="font-semibold">{{ t('org.dashboard.insufficient') }}</p><p class="text-sm">{{ fc.reason }} {{ t('org.dashboard.soldSoFar', { n: fmtNumber(fc.sold) }) }}</p></div></div>
        </div>
        <div v-if="!isOver(sel)" class="rounded-card bg-surface p-5 ring-1 ring-sep sm:p-6 xl:col-span-2">
          <div class="flex items-center justify-between gap-2"><h2 class="font-display text-2xl font-semibold">{{ t('org.dashboard.attendance') }}</h2><UiAiLabel :text="t('org.dashboard.estimate')" /></div>
          <div v-if="att" class="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2"><p class="tabular font-display text-6xl font-semibold leading-none">{{ att.lo }}–{{ att.hi }}%</p><p class="max-w-md pb-1 text-sm text-mute">{{ t('org.dashboard.attendanceText', { people: fmtNumber(att.people), n: att.scanners }, att.scanners) }}</p></div>
          <p v-else class="mt-3 text-sm text-mute">{{ t('org.dashboard.attendanceLater') }}</p>
        </div>
      </section>
    </template>
  </div>
</template>
