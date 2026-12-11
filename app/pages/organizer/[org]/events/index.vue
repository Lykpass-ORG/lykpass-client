<script setup lang="ts">
import { CalendarPlus, Copy, ExternalLink, Link2, LoaderCircle, Rocket, Search, Settings2, Trash2, TriangleAlert, Undo2, X, XCircle } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
import type { MyEventCounts, MyEventsQuery } from '~/composables/useMyEvents'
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
/** What each tab asks the API for. "Coming up" is published and not over yet, soonest first; "Past" is published and over. */
const TAB_QUERY: Record<Tab, MyEventsQuery> = {
  all: {},
  drafts: { status: ['DRAFT'] },
  upcoming: { status: ['PUBLISHED'], when: 'UPCOMING' },
  past: { status: ['PUBLISHED'], when: 'PAST' },
  cancelled: { status: ['CANCELLED'] },
}
const PER_PAGE = 10
const route = useRoute()
const router = useRouter()
const orgId = useCurrentOrganizerId()
/** `?tab=drafts` opens on that filter (the dashboard links here that way); `?page=3` on that page. */
const tab = ref<Tab>(tabs.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'all')
let wantPage = Math.min(50, Math.max(1, Number.parseInt(String(route.query.page ?? '1'), 10) || 1))

/*
 * Every search, tab, count and page comes from the API (GET /organizers/me/events and …/counts), which
 * reads the database by index and keeps each answer in Redis until one of the organizer's events changes.
 * `typed` is the box; `q` is what was asked, a moment after the typing stops (at once on Enter).
 */
const typed = ref(String(route.query.q ?? '').slice(0, 80))
const q = ref(typed.value.trim())
let typing: ReturnType<typeof setTimeout> | undefined
watch(typed, (v) => { clearTimeout(typing); typing = setTimeout(() => { q.value = v.trim() }, 300) })
const searchNow = () => { clearTimeout(typing); q.value = typed.value.trim() }
const clearSearch = () => { clearTimeout(typing); typed.value = ''; q.value = '' }
onBeforeUnmount(() => clearTimeout(typing))

const list = useCursorPages<LykEvent>((cursor) => store.readPage({ ...TAB_QUERY[tab.value], q: q.value, limit: PER_PAGE }, cursor))
const rows = computed(() => list.items.value ?? [])
const counts = ref<MyEventCounts | null>(null)
let countRun = 0
const readCounts = async () => {
  const mine = ++countRun
  try {
    const c = await store.counts({ q: q.value })
    if (mine === countRun) counts.value = c
  } catch { /* the tabs show no number until the next read */ }
}
/** A search or tab answer is on its way while the last one is still shown. */
const searching = ref(0)
const read = async (quiet: boolean) => {
  searching.value++
  try { await list.load({ quiet }) } finally { searching.value-- }
}
watch(orgId, (id) => { counts.value = null; if (id) { void readCounts(); void read(false) } }, { immediate: true })
watch(tab, () => { void read(false) })
watch(q, () => { void readCounts(); void read(true) })
// Back on the page the address names, once the first page is in.
watch(list.items, (items) => {
  if (!items || wantPage <= 1) return
  const n = wantPage
  wantPage = 1
  void list.reach(n)
})
// An event was changed or deleted here (a row's menu): read the pages shown and the counts again, in place.
watch(store.revision, () => { void readCounts(); void list.refresh() })
// The tab, the search and the page live in the address, so a reload or the back button returns to them.
watch([tab, q, list.page], () => {
  const query = { ...route.query, tab: tab.value === 'all' ? undefined : tab.value, q: q.value || undefined, page: list.page.value > 1 ? String(list.page.value) : undefined }
  if (query.tab !== route.query.tab || query.q !== route.query.q || query.page !== route.query.page) void router.replace({ query })
})
/** Nothing at all yet: the welcome, not an empty tab. */
const none = computed(() => !q.value && counts.value?.all === 0)
const loadingFirst = computed(() => !list.failed.value && list.items.value === null && counts.value === null)
const retry = () => { void readCounts(); void read(false) }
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
      <UiAppButton v-if="!none && !loadingFirst" :to="orgPath('/organizer/new')" size="lg" class="w-full sm:w-auto"><CalendarPlus class="h-4 w-4" aria-hidden />{{ t('org.nav.createEvent') }}</UiAppButton>
    </header>

    <div v-if="loadingFirst" class="space-y-3" role="status" :aria-label="t('orgEvents.list.loading')"><div class="skel h-11 w-full max-w-md rounded-card" /><div v-for="i in 4" :key="i" class="skel h-20 rounded-card" /></div>

    <div v-else-if="list.failed.value && !rows.length" class="mx-auto mt-10 max-w-md py-6 text-center" role="alert">
      <TriangleAlert class="mx-auto h-10 w-10 text-warn" aria-hidden />
      <h3 class="mt-4 font-display text-2xl font-semibold">{{ t('orgEvents.list.failed') }}</h3>
      <p class="mt-1 text-mute">{{ t('auth.err.network') }}</p>
      <UiAppButton class="mt-6" @click="retry">{{ t('orgEvents.list.retry') }}</UiAppButton>
    </div>

    <div v-else-if="none" class="mx-auto mt-10 max-w-md py-6 text-center">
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
              {{ t(`orgEvents.list.tabs.${k}`) }}<span v-if="counts" class="tabular rounded-full px-1.5 text-xs" :class="tab === k ? 'bg-white/20' : 'bg-surface text-mute'">{{ fmtNumber(counts[k]) }}</span>
            </button>
          </div>
        </div>
        <div class="relative min-w-0 lg:w-72 lg:shrink-0">
          <label for="evt-q" class="sr-only">{{ t('orgEvents.list.search') }}</label>
          <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
          <input id="evt-q" v-model="typed" type="search" maxlength="80" autocomplete="off" autocapitalize="off" enterkeyhint="search" :placeholder="t('orgEvents.list.search')" class="w-full min-w-0 rounded-card border border-line bg-paper py-2.5 pl-10 pr-11 text-base field-draw sm:pr-10 sm:text-[0.95rem] focus:outline-none [&::-webkit-search-cancel-button]:hidden" @keydown.enter.prevent="searchNow">
          <LoaderCircle v-if="searching && !typed" class="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-mute motion-reduce:animate-none" aria-hidden />
          <button v-if="typed" type="button" class="absolute right-0.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint sm:right-1.5 sm:h-8 sm:w-8" :aria-label="t('orgEvents.list.clearSearch')" @click="clearSearch"><LoaderCircle v-if="searching" class="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /><X v-else class="h-4 w-4" aria-hidden /></button>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">{{ counts ? t('orgEvents.list.shown', { n: counts[tab] }, counts[tab]) : '' }}</p>

      <div id="evt-panel" role="tabpanel" :aria-labelledby="`evt-tab-${tab}`" class="mt-4" :aria-busy="searching > 0 || list.turning.value || undefined">
        <div v-if="list.items.value === null" class="space-y-px overflow-hidden rounded-card ring-1 ring-sep" role="status" :aria-label="t('orgEvents.list.loading')"><div v-for="i in 4" :key="i" class="skel h-[4.5rem]" /></div>
        <div v-else-if="!rows.length" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
          <p class="font-display text-xl font-semibold">{{ q ? t('orgEvents.list.noMatch', { q }) : t(`orgEvents.list.none.${tab}`) }}</p>
          <p class="mt-1 text-sm text-mute">{{ q ? t('orgEvents.list.noMatchHint') : t('orgEvents.list.noneHint') }}</p>
          <UiAppButton v-if="q" variant="soft" class="mt-4" @click="clearSearch">{{ t('orgEvents.list.clearSearch') }}</UiAppButton>
          <UiAppButton v-else-if="tab !== 'all'" variant="soft" class="mt-4" @click="tab = 'all'">{{ t('orgEvents.list.showAll') }}</UiAppButton>
        </div>
        <ul v-else class="overflow-hidden rounded-card bg-surface ring-1 ring-sep transition-opacity" :class="searching ? 'opacity-60' : ''">
          <li v-for="(e, i) in rows" :key="e.id" class="flex min-w-0 items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4" :class="[i ? 'border-t border-sep' : '', actions.busy.value === e.id ? 'opacity-60' : '']" :aria-busy="actions.busy.value === e.id">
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
        <UiPager :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="rows.length" :busy="list.turning.value" scroll-to="evt-top" @update:model-value="list.go" />
      </div>
    </template>

    <OrgEventCancelDialog />
  </div>
</template>
