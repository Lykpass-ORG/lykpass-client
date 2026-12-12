<script setup lang="ts">
import { AlertCircle, CalendarDays, ChevronRight, FilePenLine, Info, ListChecks, Radio, Sparkles, Ticket, TriangleAlert, Users, Wallet } from 'lucide-vue-next'
import type { Component } from 'vue'
import { confidenceLabel } from '~/composables/useForecast'
import { PICKABLE } from '~/composables/useChosenEvent'
import type { LykEvent } from '~/types'
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
const orgPath = useOrgPath()
useHead(() => ({ title: `${t('org.nav.dashboard')} · Lykpass` }))
const org = useOrganizer()
const store = useMyEvents()
const orgId = store.orgId
/*
 * Everything here is asked of the API: the totals come added up over every event (useEventSummary), and
 * the lists are only the few rows shown. The totals are about events people can see: drafts get their
 * own "finish and publish" list.
 */
const { summary, status, load: loadSummary } = useEventSummary()
const selectedSlug = ref('')
const isOver = (e: { status: string; endsAt: string }) => ['ended', 'cancelled'].includes(e.status) || new Date(e.endsAt) < new Date()
/** A dashboard is a glance, not the list: a handful of each, and a link to the rest. */
const SHOWN = 5
const DRAFTS_SHOWN = 3
/** What is next, soonest first. With nothing coming up, `latest`: the most recent events instead. */
const upcoming = shallowRef<LykEvent[]>([])
const latest = shallowRef<LykEvent[]>([])
const drafts = shallowRef<LykEvent[]>([])
const lists = ref<'loading' | 'ready' | 'error'>('loading')
let run = 0
const loadLists = async (fresh = false) => {
  const mine = ++run
  if (fresh || lists.value === 'error') lists.value = 'loading'
  try {
    const [next, unfinished] = await Promise.all([
      store.readPage({ status: ['PUBLISHED'], when: 'UPCOMING', limit: SHOWN }),
      store.readPage({ status: ['DRAFT'], limit: DRAFTS_SHOWN }),
    ])
    const recent = next.items.length ? [] : (await store.readPage({ status: PICKABLE, limit: SHOWN })).items
    if (mine !== run) return
    upcoming.value = next.items
    latest.value = recent
    drafts.value = unfinished.items
    lists.value = 'ready'
  } catch {
    if (mine === run && lists.value !== 'ready') lists.value = 'error'
  }
}
const retry = () => { void loadSummary(); void loadLists() }
watch(orgId, (id) => { if (id) { selectedSlug.value = ''; void loadLists(true) } }, { immediate: true })
// Coming back to the dashboard asks for the totals again; what is known stays on screen meanwhile.
onMounted(() => { void loadSummary() })
const failed = computed(() => status.value === 'error' || lists.value === 'error')
const ready = computed(() => !!summary.value && lists.value === 'ready')
const counts = computed(() => summary.value?.counts ?? { all: 0, drafts: 0, upcoming: 0, past: 0, cancelled: 0 })
/** Events people can see. */
const live = computed(() => counts.value.all - counts.value.drafts)
/** One per currency. Two or more get a row each (OrgCurrencySales); one is the big figure. Door staff get none: they never see money. */
const sales = computed(() => summary.value?.sales ?? [])
const headline = computed(() => (sales.value[0]
  ? { label: t('org.dashboard.gross'), value: fmtNaira(sales.value[0].gross, sales.value[0].currency) }
  : { label: t('org.dashboard.tiles.sold'), value: fmtNumber(totals.value.sold) }))
const shown = computed(() => (upcoming.value.length ? upcoming.value : latest.value))
const sel = computed(() => shown.value.find((e) => e.slug === selectedSlug.value) ?? shown.value[0])
const fc = computed(() => (sel.value ? forecastFor(sel.value) : null))
const att = computed(() => (sel.value && fc.value?.enough ? attendanceFor(sel.value, fc.value.finalMid) : null))

const now = new Date()
const auth = useAuth()
const helloName = computed(() => auth.state.value.organizer?.display_name || auth.state.value.user?.full_name?.split(' ')[0] || 'Lykpass')
const hello = computed(() => t(`org.dashboard.greeting.${now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'}`, { name: helloName.value }))
const today = computed(() => fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' }))

const totals = computed(() => {
  const sold = summary.value?.ticketsSold ?? 0
  const group = summary.value?.groupTickets ?? 0
  return { sold, group, groupPct: sold ? Math.round((group / sold) * 100) : 0, guests: org.value.guests.length }
})
const palette = ['var(--brand)', 'color-mix(in srgb, var(--ink) 82%, transparent)', 'color-mix(in srgb, var(--ink) 58%, transparent)', 'color-mix(in srgb, var(--ink) 40%, transparent)', 'color-mix(in srgb, var(--ink) 26%, transparent)', 'color-mix(in srgb, var(--ink) 16%, transparent)']
/** The events that sold the most, and how many more sold something. Nothing is listed before the first sale. */
const bySales = computed(() => {
  const total = Math.max(1, totals.value.sold)
  const best = summary.value?.bestSellers ?? []
  const top = best.map((b, i) => ({ id: b.id, name: b.title, sold: b.sold, pct: (b.sold / total) * 100, color: palette[i % palette.length]! }))
  return { top, more: Math.max(0, (summary.value?.sellers ?? 0) - top.length), morePct: Math.max(0, 100 - top.reduce((x, b) => x + b.pct, 0)) }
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
  const online = summary.value?.nextOnline
  if (online && !org.value.lyklukLinked) out.push({ icon: Radio, tone: 'text-brand-ink', text: t('org.dashboard.att.stream', { title: online.title }), to: '/organizer/stream' })
  for (const x of summary.value?.lowStock ?? [])
    out.push({ icon: AlertCircle, tone: 'text-warn', text: t('org.dashboard.att.low', { tier: x.tier, title: x.title, n: x.remaining }, x.remaining), to: `/organizer/attendees?event=${x.slug}` })
  const noGuests = upcoming.value.find((e) => !org.value.guests.some((g) => g.slug === e.slug))
  if (noGuests) out.push({ icon: ListChecks, tone: 'text-mute', text: t('org.dashboard.att.noGuests', { title: noGuests.title }), to: '/organizer/attendees?tab=guestlist' })
  const promo = upcoming.value[0]
  if (promo) out.push({ icon: Sparkles, tone: 'text-mute', text: t('org.dashboard.att.promo', { title: promo.title }), to: `/organizer/marketing?event=${promo.slug}` })
  return out.slice(0, 4)
})
const pctOf = (e: LykEvent) => Math.round((soldOf(e) / Math.max(1, capacityOf(e))) * 100)
</script>

<template>
  <div class="dash">
    <div v-if="failed && !ready" class="mx-auto mt-10 max-w-md py-6 text-center" role="alert">
      <TriangleAlert class="mx-auto h-10 w-10 text-warn" aria-hidden />
      <h2 class="mt-4 font-display text-2xl font-semibold">{{ t('orgEvents.list.failed') }}</h2>
      <p class="mt-1 text-mute">{{ t('auth.err.network') }}</p>
      <UiAppButton class="mt-6" @click="retry">{{ t('orgEvents.list.retry') }}</UiAppButton>
    </div>

    <template v-else-if="!ready">
      <div class="space-y-3" aria-busy="true" :aria-label="t('org.dashboard.loading')"><div class="skel h-4 w-40 rounded-md" /><div class="skel h-10 w-72 rounded-lg" /><div class="mt-6 grid gap-3 md:grid-cols-2"><div class="skel h-44 rounded-panel" /><div class="skel h-44 rounded-panel" /></div><div class="grid grid-cols-2 gap-3 lg:grid-cols-4"><div v-for="i in 4" :key="i" class="skel h-28 rounded-panel" /></div></div>
    </template>

    <template v-else-if="!counts.all">
      <div class="mx-auto mt-10 max-w-md py-6 text-center">
        <BrandBoris :size="84" class="mx-auto" grounded />
        <h2 class="mt-5 font-display text-3xl font-semibold">{{ t('org.dashboard.empty.title') }}</h2>
        <p class="mt-2 text-mute">{{ t('org.dashboard.empty.text') }}</p>
        <UiAppButton :to="orgPath('/organizer/new')" size="lg" class="mt-6">{{ t('org.palette.createEvent') }}</UiAppButton>
      </div>
    </template>

    <template v-else>
      <header class="mb-8">
        <h2 class="font-display text-5xl font-semibold leading-none sm:text-6xl">{{ today }}</h2>
        <p class="mt-3 text-mute"><span class="font-medium text-ink">{{ hello }}</span> {{ t('org.dashboard.intro') }}</p>
      </header>
      <section v-if="drafts.length" class="mb-10" aria-labelledby="dr-h">
        <div class="mb-3 px-0.5"><h2 id="dr-h" class="font-display text-3xl font-semibold">{{ t('orgEvents.dash.draftsTitle') }}</h2><p class="mt-1 text-sm text-mute">{{ t('orgEvents.dash.draftsHint') }}</p></div>
        <ul class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(e, i) in drafts" :key="e.id" :class="i ? 'border-t border-sep' : ''">
            <NuxtLink :to="orgPath(`/organizer/events/${e.slug}`)" class="group flex min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-tint/70 active:bg-tint/70 sm:gap-4">
              <span class="grid h-12 w-12 shrink-0 place-items-center rounded-tag bg-tint text-mute"><FilePenLine class="h-5 w-5" :stroke-width="1.5" aria-hidden /></span>
              <span class="min-w-0 flex-1"><span class="block truncate font-medium">{{ e.title }}</span><span class="block truncate text-sm text-mute">{{ e.publishBlockers?.length ? t('orgEvents.dash.needs', { list: blockerList(e.publishBlockers) }) : t('orgEvents.dash.readyToPublish') }}</span></span>
              <span class="hidden shrink-0 text-sm font-semibold text-brand-ink sm:inline">{{ t('orgEvents.dash.finish') }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
            </NuxtLink>
          </li>
        </ul>
        <NuxtLink v-if="counts.drafts > drafts.length" :to="orgPath({ path: '/organizer/events', query: { tab: 'drafts' } })" class="mt-3 inline-flex min-h-10 items-center gap-1 px-0.5 text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">{{ t('orgEvents.dash.seeAllDrafts', { n: fmtNumber(counts.drafts) }) }} <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink>
      </section>

      <div v-if="!live" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep sm:p-10">
        <h2 class="font-display text-2xl font-semibold">{{ t('orgEvents.dash.noLive.title') }}</h2>
        <p class="mx-auto mt-2 max-w-md text-mute">{{ t('orgEvents.dash.noLive.text') }}</p>
        <UiAppButton :to="orgPath('/organizer/events')" variant="soft" class="mt-5">{{ t('orgEvents.dash.allEvents') }}</UiAppButton>
      </div>

      <section v-if="live" :aria-label="t('org.dashboard.summary')" class="space-y-3">
        <OrgCurrencySales v-if="sales.length > 1" :key="orgId ?? ''" :sales="sales" :tickets="totals.sold" :events="live" :all-events="counts.all" />
        <div v-else class="dash-in rounded-card bg-surface p-5 text-ink ring-1 ring-sep [container-type:inline-size] sm:p-6">
          <div class="flex items-center gap-2 text-[0.82rem] text-mute"><Wallet class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ headline.label }}</div>
          <p class="tabular mt-3 font-display font-semibold leading-none" :style="{ '--chars': headline.value.length, fontSize: 'min(5.5rem, calc(100cqw / var(--chars) * 2.2))' }">{{ headline.value }}</p>
          <p class="mt-1.5 text-[0.9rem] text-mute">{{ t('org.dashboard.grossNote', { tickets: t('org.count.tickets', { n: fmtNumber(totals.sold) }, totals.sold), events: t('org.count.events', { n: fmtNumber(live) }, live) }) }}</p>
          <template v-if="bySales.top.length">
            <div class="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-tag bg-sep" role="img" :aria-label="t('org.dashboard.byEvent', { list: bySales.top.map((b) => `${b.name} ${b.sold}`).join(', ') })"><div v-for="b in bySales.top" :key="b.id" class="h-full" :style="{ width: b.pct + '%', background: b.color }" /><div v-if="bySales.more" class="h-full bg-line" :style="{ width: bySales.morePct + '%' }" /></div>
            <h3 class="mt-5 text-[0.82rem] font-semibold text-mute">{{ t('orgEvents.dash.bestSellers') }}</h3>
            <ul class="mt-2.5 grid gap-x-8 gap-y-2.5 text-[0.9rem] sm:grid-cols-2">
              <li v-for="b in bySales.top" :key="b.id" class="flex min-w-0 items-center gap-2.5"><span class="h-2.5 w-2.5 shrink-0 rounded-[2px]" :style="{ background: b.color }" /><span class="min-w-0 flex-1 truncate text-mute">{{ b.name }}</span><span class="tabular font-semibold">{{ fmtNumber(b.sold) }}</span><span class="tabular w-10 text-right text-mute">{{ Math.round(b.pct) }}%</span></li>
            </ul>
          </template>
          <p v-else class="mt-5 border-t border-sep pt-4 text-[0.9rem] text-mute">{{ t('orgEvents.dash.noSalesYet') }}</p>
          <NuxtLink :to="orgPath('/organizer/events')" class="mt-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"><template v-if="bySales.more">{{ t('orgEvents.dash.andMore', { n: fmtNumber(bySales.more) }, bySales.more) }} · </template>{{ t('orgEvents.dash.seeAllEvents', { n: fmtNumber(counts.all) }) }} <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink>
        </div>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <OrgStatTile :icon="CalendarDays" tone="blue" :label="t('org.dashboard.tiles.upcoming')" :value="fmtNumber(counts.upcoming)" :footnote="t('org.dashboard.tiles.upcomingNote')" :delay="60" />
          <OrgStatTile :icon="Ticket" tone="teal" :label="t('org.dashboard.tiles.sold')" :value="fmtNumber(totals.sold)" :footnote="t('org.dashboard.tiles.soldNote')" :delay="110" />
          <OrgStatTile :icon="Users" tone="indigo" :label="t('org.dashboard.tiles.group')" :value="`${totals.groupPct}%`" :footnote="t('org.dashboard.tiles.groupNote', { n: fmtNumber(totals.group) })" :delay="160" :to="orgPath('/organizer/attendees')" />
          <OrgStatTile :icon="ListChecks" tone="green" :label="t('org.dashboard.tiles.guests')" :value="fmtNumber(totals.guests)" :footnote="t('org.dashboard.tiles.guestsNote')" :delay="210" :to="orgPath('/organizer/attendees?tab=guestlist')" />
        </div>
      </section>

      <section v-if="attention.length" class="mt-10" aria-labelledby="att-h">
        <div class="mb-3 flex items-baseline justify-between px-0.5"><h2 id="att-h" class="font-display text-3xl font-semibold">{{ t('org.dashboard.attention') }}</h2></div>
        <ul class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(a, i) in attention" :key="a.text" :class="i ? 'border-t border-sep' : ''">
            <NuxtLink :to="orgPath(a.to)" class="group flex min-h-12 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-tint/70 active:bg-tint/70">
              <component :is="a.icon" class="h-[1.125rem] w-[1.125rem] shrink-0" :class="a.tone" :stroke-width="1.5" aria-hidden />
              <span class="min-w-0 flex-1 text-[0.93rem]">{{ a.text }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
            </NuxtLink>
          </li>
        </ul>
      </section>

      <section v-if="shown.length" class="mt-10" aria-labelledby="ev-h">
        <div class="mb-3 px-0.5"><h2 id="ev-h" class="font-display text-3xl font-semibold">{{ upcoming.length ? t('orgEvents.dash.nextUp') : t('orgEvents.dash.latest') }}</h2><p class="mt-1 text-sm text-mute">{{ upcoming.length ? t('orgEvents.dash.nextUpHint') : t('orgEvents.dash.latestHint') }}</p></div>
        <ul class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(e, i) in shown" :key="e.id" :class="i ? 'border-t border-sep' : ''">
            <button type="button" class="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-tint/70 sm:gap-4" :class="sel?.id === e.id ? 'bg-tint-2/60' : 'hover:bg-tint/70'" :aria-pressed="sel?.id === e.id" @click="selectedSlug = e.slug">
              <img :src="e.image" alt="" class="h-12 w-12 shrink-0 rounded-tag object-cover" />
              <!-- On phones the status sits under the event's details, so the title keeps the row's width. -->
              <span class="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-4">
                <span class="w-full min-w-0 sm:flex-1"><span class="block truncate font-medium">{{ e.title }}</span><span class="block truncate text-sm text-mute">{{ fmtDate(e.startsAt, undefined, e.timezone) }}<template v-if="placeLabel(e)"> · {{ placeLabel(e) }}</template> · {{ t('org.dashboard.soldOf', { sold: fmtNumber(soldOf(e)), total: fmtNumber(capacityOf(e)) }) }}</span></span>
                <OrgEventStateBadge class="shrink-0" :event="e" />
              </span>
              <span class="relative grid shrink-0 place-items-center"><OrgRing :pct="pctOf(e)" :size="42" :stroke="4.5" /><span class="tabular absolute text-[0.68rem] font-semibold">{{ pctOf(e) }}%</span></span>
            </button>
          </li>
        </ul>
        <NuxtLink v-if="counts.all > shown.length" :to="orgPath('/organizer/events')" class="mt-3 inline-flex min-h-10 items-center gap-1 px-0.5 text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">{{ t('orgEvents.dash.seeAllEvents', { n: fmtNumber(counts.all) }) }} <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink>
      </section>

      <div v-if="sel" class="mt-10 flex flex-wrap items-center justify-between gap-3"><h2 class="font-display text-3xl font-semibold">{{ sel.title }}</h2><NuxtLink :to="orgPath(`/organizer/events/${sel.slug}`)" class="inline-flex shrink-0 items-center gap-1.5 rounded-ctl bg-grp px-4 py-2 text-sm font-semibold hover:bg-tint-2 active:bg-tint-2 max-sm:min-h-10">{{ t('org.nav.manageEvent') }} <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink></div>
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
          <div class="flex flex-wrap items-center justify-between gap-2"><div class="min-w-0"><h2 class="font-display text-2xl font-semibold">{{ isOver(sel) ? t('org.dashboard.finalSales') : t('org.dashboard.forecast') }}</h2><p class="text-sm text-mute">{{ sel.title }}</p></div><UiAiLabel v-if="!isOver(sel)" :text="t('org.dashboard.estimate')" /></div>
          <div v-if="isOver(sel)" class="mt-4 border-t border-sep pt-4 text-sm"><p class="font-semibold">{{ sel.status === 'cancelled' ? t('org.ops.block.cancelled') : t('org.ops.block.ended') }}</p><p class="mt-1 text-mute">{{ t('org.dashboard.overText', { sold: fmtNumber(soldOf(sel)), total: fmtNumber(capacityOf(sel)), gross: naira(grossOf(sel), sel.currency) }) }}</p></div>
          <template v-else-if="fc?.enough"><i18n-t keypath="org.dashboard.expected" tag="p" scope="global" class="mt-3 text-[0.93rem]"><template #range><strong class="tabular">{{ t('org.dashboard.range', { lo: fmtNumber(fc.finalLo), hi: fmtNumber(fc.finalHi) }) }}</strong></template><template #confidence><strong>{{ confidenceLabel(fc.confidence) }}</strong></template></i18n-t><div class="mt-3"><ForecastChart :f="fc" /></div></template>
          <div v-else-if="fc" class="mt-4 flex gap-3 rounded-card bg-warn-tint p-4 text-warn"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><div><p class="font-semibold">{{ t('org.dashboard.insufficient') }}</p><p class="text-sm">{{ fc.reason }} {{ t('org.dashboard.soldSoFar', { n: fmtNumber(fc.sold) }) }}</p></div></div>
        </div>
        <div v-if="!isOver(sel)" class="rounded-card bg-surface p-5 ring-1 ring-sep sm:p-6 xl:col-span-2">
          <div class="flex items-center justify-between gap-2"><h2 class="font-display text-2xl font-semibold">{{ t('org.dashboard.attendance') }}</h2><UiAiLabel :text="t('org.dashboard.estimate')" /></div>
          <div v-if="att" class="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2"><p class="tabular font-display text-5xl font-semibold leading-none sm:text-6xl">{{ att.lo }}–{{ att.hi }}%</p><p class="max-w-md pb-1 text-sm text-mute">{{ t('org.dashboard.attendanceText', { people: fmtNumber(att.people), n: att.scanners }, att.scanners) }}</p></div>
          <p v-else class="mt-3 text-sm text-mute">{{ t('org.dashboard.attendanceLater') }}</p>
        </div>
      </section>
    </template>
  </div>
</template>
