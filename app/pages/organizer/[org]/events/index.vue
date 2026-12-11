<script setup lang="ts">
import { CalendarPlus, Copy, ExternalLink, Link2, Rocket, Search, Settings2, Trash2, TriangleAlert, Undo2, X, XCircle } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
import type { RowMenuItem } from '~/components/org/event/RowMenu.vue'

definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
const orgPath = useOrgPath()
const localePath = useLocalePath()
useHead(() => ({ title: `${t('org.nav.myEvents')} · Lykpass` }))
const store = useMyEvents()
const actions = useEventActions()

type Tab = 'all' | 'drafts' | 'upcoming' | 'past' | 'cancelled'
const tabs: Tab[] = ['all', 'drafts', 'upcoming', 'past', 'cancelled']
const route = useRoute()
/** `?tab=drafts` opens on that filter (the dashboard links here that way). */
const tab = ref<Tab>(tabs.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'all')
const q = ref('')
const inTab = (e: LykEvent, which: Tab) => {
  const s = orgEventState(e)
  return which === 'all' || (which === 'drafts' ? s === 'draft' : which === 'cancelled' ? s === 'cancelled' : which === 'past' ? s === 'ended' : !['draft', 'cancelled', 'ended'].includes(s))
}
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const found = computed(() => {
  const n = fold(q.value.trim())
  return n ? store.events.value.filter((e) => fold(`${e.title} ${e.venue} ${e.city} ${e.tags.join(' ')}`).includes(n)) : store.events.value
})
const counts = computed(() => Object.fromEntries(tabs.map((k) => [k, found.value.filter((e) => inTab(e, k)).length])) as Record<Tab, number>)
const rows = computed(() => {
  const list = found.value.filter((e) => inTab(e, tab.value))
  // What is coming up reads soonest first; everything else newest first (the store's order).
  return tab.value === 'upcoming' ? [...list].reverse() : list
})
/** Ten at a time; the page is in the address, so a reload or the back button returns to it. */
const paged = usePaged(rows, 10, { query: 'page', resetOn: [tab, q] })
/** The row of filters scrolls sideways on a phone: a tapped one that was half off the edge slides into view. */
const pickTab = (k: Tab, e: MouseEvent) => { tab.value = k; (e.currentTarget as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }
const onTabKey = (e: KeyboardEvent) => {
  const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!by) return
  e.preventDefault()
  tab.value = tabs[(tabs.indexOf(tab.value) + by + tabs.length) % tabs.length]!
  nextTick(() => document.getElementById(`evt-tab-${tab.value}`)?.focus())
}

const pct = (e: LykEvent) => Math.min(100, Math.round((soldOf(e) / Math.max(1, capacityOf(e))) * 100))
const menu = (e: LykEvent): RowMenuItem[] => {
  const draft = e.status === 'draft'
  const cancelled = e.status === 'cancelled'
  return [
    { key: 'manage', label: t('org.nav.manageEvent'), icon: Settings2, to: actions.managePath(e) },
    { key: 'view', label: t('org.event.viewPublic'), icon: ExternalLink, to: localePath(`/events/${e.slug}`), why: draft ? t('orgEvents.actions.why.viewDraft') : '' },
    { key: 'copy', label: t('orgEvents.actions.copyLink'), icon: Link2, run: () => actions.copyLink(e), why: draft ? t('orgEvents.actions.why.viewDraft') : '' },
    { key: 'dup', label: t('orgEvents.actions.duplicate'), icon: Copy, run: () => actions.duplicate(e) },
    ...(draft ? [{ key: 'publish', label: t('orgEvents.actions.publish'), icon: Rocket, run: () => { void actions.publish(e) }, why: actions.publishBlock(e) }]
      : cancelled ? [] : [{ key: 'unpublish', label: t('orgEvents.actions.unpublish'), icon: Undo2, run: () => { void actions.unpublish(e) }, why: actions.unpublishBlock(e) }]),
    ...(draft || cancelled ? [] : [{ key: 'cancel', label: t('org.event.cancel.button'), icon: XCircle, run: () => actions.askCancel(e), tone: 'bad' as const }]),
    { key: 'delete', label: t('orgEvents.actions.delete'), icon: Trash2, run: () => { void actions.remove(e) }, why: actions.deleteBlock(e), tone: 'bad' as const },
  ]
}
</script>

<template>
  <div class="min-w-0">
    <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0"><h2 class="font-display text-4xl font-semibold sm:text-5xl">{{ t('org.nav.myEvents') }}</h2><p class="mt-2 text-mute">{{ t('orgEvents.list.intro') }}</p></div>
      <UiAppButton v-if="store.events.value.length" :to="orgPath('/organizer/new')" size="lg" class="w-full sm:w-auto"><CalendarPlus class="h-4 w-4" aria-hidden />{{ t('org.nav.createEvent') }}</UiAppButton>
    </header>

    <div v-if="store.loading.value" class="space-y-3" role="status" :aria-label="t('orgEvents.list.loading')"><div class="skel h-11 w-full max-w-md rounded-card" /><div v-for="i in 4" :key="i" class="skel h-20 rounded-card" /></div>

    <div v-else-if="store.failed.value && !store.events.value.length" class="mx-auto mt-10 max-w-md py-6 text-center" role="alert">
      <TriangleAlert class="mx-auto h-10 w-10 text-warn" aria-hidden />
      <h3 class="mt-4 font-display text-2xl font-semibold">{{ t('orgEvents.list.failed') }}</h3>
      <p class="mt-1 text-mute">{{ store.error.value || t('auth.err.network') }}</p>
      <UiAppButton class="mt-6" @click="store.load(true)">{{ t('orgEvents.list.retry') }}</UiAppButton>
    </div>

    <div v-else-if="!store.events.value.length" class="mx-auto mt-10 max-w-md py-6 text-center">
      <BrandBoris :size="84" class="mx-auto" grounded />
      <h3 class="mt-5 font-display text-3xl font-semibold">{{ t('org.dashboard.empty.title') }}</h3>
      <p class="mt-2 text-mute">{{ t('orgEvents.list.emptyText') }}</p>
      <UiAppButton :to="orgPath('/organizer/new')" size="lg" class="mt-6"><CalendarPlus class="h-4 w-4" aria-hidden />{{ t('org.nav.createEvent') }}</UiAppButton>
    </div>

    <template v-else>
      <div id="evt-top" class="flex min-w-0 scroll-mt-24 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div class="hide-scrollbar -mx-4 min-w-0 overflow-x-auto overscroll-x-contain px-4 py-1 sm:-mx-1 sm:px-1" role="tablist" :aria-label="t('orgEvents.list.filter')" @keydown="onTabKey">
          <div class="flex w-max gap-1.5">
            <button v-for="k in tabs" :id="`evt-tab-${k}`" :key="k" type="button" role="tab" :aria-selected="tab === k" aria-controls="evt-panel" :tabindex="tab === k ? 0 : -1"
              class="inline-flex shrink-0 items-center gap-1.5 rounded-ctl px-3.5 py-2 text-sm font-semibold transition-colors max-sm:min-h-10" :class="tab === k ? 'bg-pick text-on-pick' : 'bg-grp text-ink-2 hover:bg-tint-2'" @click="pickTab(k, $event)">
              {{ t(`orgEvents.list.tabs.${k}`) }}<span class="tabular rounded-full px-1.5 text-xs" :class="tab === k ? 'bg-white/20' : 'bg-surface text-mute'">{{ fmtNumber(counts[k]) }}</span>
            </button>
          </div>
        </div>
        <div class="relative min-w-0 lg:w-72 lg:shrink-0">
          <label for="evt-q" class="sr-only">{{ t('orgEvents.list.search') }}</label>
          <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
          <input id="evt-q" v-model="q" type="search" autocomplete="off" autocapitalize="off" enterkeyhint="search" :placeholder="t('orgEvents.list.search')" class="w-full min-w-0 rounded-card border border-line bg-paper py-2.5 pl-10 pr-11 text-base field-draw sm:pr-10 sm:text-[0.95rem] focus:outline-none [&::-webkit-search-cancel-button]:hidden">
          <button v-if="q" type="button" class="absolute right-0.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint sm:right-1.5 sm:h-8 sm:w-8" :aria-label="t('orgEvents.list.clearSearch')" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">{{ t('orgEvents.list.shown', { n: rows.length }, rows.length) }}</p>

      <div id="evt-panel" role="tabpanel" :aria-labelledby="`evt-tab-${tab}`" class="mt-4">
        <div v-if="!rows.length" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
          <p class="font-display text-xl font-semibold">{{ q.trim() ? t('orgEvents.list.noMatch', { q: q.trim() }) : t(`orgEvents.list.none.${tab}`) }}</p>
          <p class="mt-1 text-sm text-mute">{{ q.trim() ? t('orgEvents.list.noMatchHint') : t('orgEvents.list.noneHint') }}</p>
          <UiAppButton v-if="q.trim()" variant="soft" class="mt-4" @click="q = ''">{{ t('orgEvents.list.clearSearch') }}</UiAppButton>
          <UiAppButton v-else-if="tab !== 'all'" variant="soft" class="mt-4" @click="tab = 'all'">{{ t('orgEvents.list.showAll') }}</UiAppButton>
        </div>
        <ul v-else class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(e, i) in paged.rows.value" :key="e.id" class="flex min-w-0 items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4" :class="[i ? 'border-t border-sep' : '', actions.busy.value === e.id ? 'opacity-60' : '']" :aria-busy="actions.busy.value === e.id">
            <NuxtLink :to="actions.managePath(e)" class="group flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
              <img :src="e.image" alt="" loading="lazy" class="aspect-video w-16 shrink-0 rounded-tag bg-tint object-cover sm:w-24">
              <span class="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
                <span class="min-w-0 md:flex-1">
                  <span class="block truncate font-medium group-hover:underline">{{ e.title }}</span>
                  <span class="block truncate text-sm text-mute">{{ fmtDate(e.startsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, e.timezone) }} · {{ fmtTime(e.startsAt, e.timezone) }} {{ zoneLabel(e.timezone, e.startsAt) }}<template v-if="placeLabel(e)"> · {{ placeLabel(e) }}</template></span>
                </span>
                <OrgEventStateBadge :event="e" class="md:w-36 md:shrink-0" />
                <span class="block min-w-0 md:w-40 md:shrink-0">
                  <template v-if="e.status !== 'draft'">
                    <span class="tabular block text-xs text-mute">{{ t('org.dashboard.soldOf', { sold: fmtNumber(soldOf(e)), total: fmtNumber(capacityOf(e)) }) }}</span>
                    <span class="mt-1 block h-1.5 max-w-40 overflow-hidden rounded-full bg-tint" role="img" :aria-label="`${pct(e)}%`"><span class="block h-full rounded-full bg-brand" :style="{ width: `${pct(e)}%` }" /></span>
                  </template>
                  <span v-else class="block text-xs text-mute">{{ e.publishBlockers?.length ? t('orgEvents.dash.needs', { list: blockerList(e.publishBlockers) }) : t('orgEvents.dash.readyToPublish') }}</span>
                </span>
              </span>
            </NuxtLink>
            <OrgEventRowMenu :items="menu(e)" :label="t('orgEvents.list.menu', { title: e.title })" :disabled="!!actions.busy.value" />
          </li>
        </ul>
        <UiPager v-model="paged.page.value" :total="paged.total.value" :per-page="paged.perPage" scroll-to="evt-top" />
      </div>
    </template>

    <OrgEventCancelDialog />
  </div>
</template>
