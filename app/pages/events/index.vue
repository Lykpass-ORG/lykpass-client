<script setup lang="ts">
import { RefreshCw, SlidersHorizontal, WifiOff, X } from 'lucide-vue-next'
import { categories } from '~/data/events'
import type { EventFormat } from '~/types'
import type { ApiEventCity } from '~/utils/api'
import { WHEN_PRESETS, type DiscoverFilters, type WhenPreset } from '~/utils/discover'

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const abs = useAbsoluteUrl()
const api = useApi()

// The address holds the filters; GET /events applies them. Nothing is filtered in the browser.
const filters = computed(() => readFilters(route.query))
const active = computed(() => Object.keys(filtersQuery(filters.value)).length > 0)
// "Today" starts at the visitor's midnight. The server can't know their zone, so it renders in the default one.
const zone = ref(DEFAULT_TIME_ZONE)
onMounted(() => { zone.value = browserTimeZone() })

const feed = useEventFeed('discover', () => discoverPath(filters.value, zone.value))
const cityRows = useAsyncData('event-cities', () => api.get<ApiEventCity[]>('/events/cities').then((r) => r.data).catch(() => [] as ApiEventCity[]))
await Promise.all([feed.ready, cityRows])
const { items, pending, failed, hasMore, loadingMore, moreFailed } = feed

// The canonical is always the plain /events page (searches are not separate pages to index).
usePageSeo(() => ({
  title: filters.value.q ? t('seo.events.searchTitle', { q: filters.value.q.slice(0, 60) }) : t('seo.events.title'),
  description: t('seo.events.description'),
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.value.map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(localePath(`/events/${e.slug}`)), name: e.title })),
  },
}))

const apply = (next: DiscoverFilters) => router.push(localePath({ path: '/events', query: filtersQuery(next) }))
// Boris's reading of a sentence is shown as such until a filter is changed by hand.
const understood = ref(false)
const set = (patch: Partial<DiscoverFilters>) => { understood.value = false; return apply({ ...filters.value, ...patch }) }
const clearAll = () => { understood.value = false; bar.value = ''; return apply(noFilters()) }

/* Search: a sentence is read into the same filters; with AI search switched off the words are searched as typed. */
const flags = useAiFlags()
const cities = computed(() => {
  const names = new Intl.DisplayNames([locale.value], { type: 'region' })
  const byName = new Map<string, { city: string; country: string; events: number }>()
  for (const c of cityRows.data.value ?? []) {
    const had = byName.get(c.city.toLowerCase())
    if (had) had.events += c.events
    else byName.set(c.city.toLowerCase(), { city: c.city, country: names.of(c.country) ?? c.country, events: c.events })
  }
  return [...byName.values()]
})
const bar = ref(filters.value.q)
let holdBar = false
watch(() => filters.value.q, (v) => { if (!holdBar) bar.value = v })
const ask = async (text: string) => {
  const read = flags.value.search ? parseAsk(text, cities.value.map((c) => c.city)) : { ...noFilters(), q: text.slice(0, 80) }
  const now = filters.value
  const dated = !!(read.when || read.from || read.to)
  understood.value = flags.value.search && Object.keys(filtersQuery({ ...read, q: '' })).length > 0
  holdBar = true // what was typed stays in the box, even when all of it became filters
  await apply({
    q: read.q, city: read.city || now.city, category: read.category || now.category, format: read.format || now.format, free: read.free || now.free,
    when: dated ? read.when : now.when, from: dated ? read.from : now.from, to: dated ? read.to : now.to,
  })
  await nextTick()
  holdBar = false
}

/* The filter panel. */
const filtersOpen = ref(false)
const cityOptions = computed(() => {
  const list = cities.value.map((c) => ({ value: c.city, label: c.city, hint: `${c.country} · ${t('discover.events.count', c.events)}` }))
  const picked = filters.value.city
  if (picked && !list.some((o) => o.value.toLowerCase() === picked.toLowerCase())) list.unshift({ value: picked, label: picked, hint: '' })
  return [{ value: '', label: t('discover.events.filters.anywhere'), hint: '' }, ...list]
})
const city = computed({ get: () => cityOptions.value.find((o) => o.value.toLowerCase() === filters.value.city.toLowerCase())?.value ?? '', set: (v: string) => { void set({ city: v }) } })
const formatOptions = computed<[EventFormat | '', string][]>(() => [['', t('discover.events.filters.any')], ['in-person', formatLabel('in-person')], ['online', formatLabel('online')], ['hybrid', formatLabel('hybrid')]])
const whenKeys: Record<WhenPreset, string> = { today: 'today', tomorrow: 'tomorrow', weekend: 'thisWeekend', week: 'thisWeek', 'next-week': 'nextWeek' }
const ranged = computed(() => !!(filters.value.from || filters.value.to))
const rangeOpen = ref(ranged.value)
watch(ranged, (v) => { if (v) rangeOpen.value = true })
watch(() => filters.value.when, (v) => { if (v) rangeOpen.value = false })
const today = computed(() => todayIn(zone.value))
const setFrom = (from: string) => set({ when: '', from, to: filters.value.to && filters.value.to < from ? '' : filters.value.to })
const setTo = (to: string) => set({ when: '', to })
const day = (date: string) => fmtDate(`${date}T12:00:00Z`, { day: 'numeric', month: 'short' }, 'UTC')

/** What is being filtered on, each with the change that takes it away. */
const chips = computed(() => {
  const f = filters.value
  const out: { id: string; label: string; off: Partial<DiscoverFilters> }[] = []
  if (f.q) out.push({ id: 'q', label: `“${f.q}”`, off: { q: '' } })
  if (f.city) out.push({ id: 'city', label: city.value || f.city, off: { city: '' } })
  if (f.category) out.push({ id: 'category', label: categoryLabel(f.category), off: { category: '' } })
  if (f.format) out.push({ id: 'format', label: formatLabel(f.format), off: { format: '' } })
  if (f.when) out.push({ id: 'date', label: t(`search.date.${whenKeys[f.when]}`), off: { when: '' } })
  else if (f.from && f.to) out.push({ id: 'date', label: f.from === f.to ? day(f.from) : `${day(f.from)} – ${day(f.to)}`, off: { from: '', to: '' } })
  else if (f.from) out.push({ id: 'date', label: t('discover.events.filters.fromDate', { date: day(f.from) }), off: { from: '' } })
  else if (f.to) out.push({ id: 'date', label: t('discover.events.filters.untilDate', { date: day(f.to) }), off: { to: '' } })
  if (f.free) out.push({ id: 'free', label: t('discover.events.filters.free'), off: { free: false } })
  return out
})
const remove = (c: { id: string; off: Partial<DiscoverFilters> }) => { if (c.id === 'q') bar.value = ''; return set(c.off) }
const pill = 'min-h-10 shrink-0 rounded-ctl px-3.5 py-2 text-sm transition-colors duration-150 active:scale-[0.97]'
const on = 'bg-pick text-on-pick'
const off = 'bg-tint text-ink hover:bg-tint-2'
</script>

<template>
  <div class="mx-auto max-w-[78rem] px-4 pb-8 pt-5 sm:px-8 sm:pt-8">
    <div class="mx-auto max-w-3xl">
      <AskBar v-model="bar" size="md" @submit="ask" />
      <p v-if="!flags.search" class="mt-4 flex items-start gap-3 rounded-card bg-warn-tint p-4 text-sm text-warn" role="status">
        <WifiOff class="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>{{ t('discover.events.aiOff') }} {{ t('discover.events.bookingNormal') }}</span>
      </p>
    </div>

    <div class="hide-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mt-6 sm:px-0" role="group" :aria-label="t('discover.events.filters.category')">
      <button type="button" :aria-pressed="!filters.category" :class="[pill, !filters.category ? on : off]" @click="set({ category: '' })">{{ t('discover.events.filters.allCategories') }}</button>
      <button v-for="c in categories" :key="c" type="button" :aria-pressed="filters.category === c" :class="[pill, filters.category === c ? on : off]" @click="set({ category: filters.category === c ? '' : c })">{{ categoryLabel(c) }}</button>
    </div>

    <div class="mt-3 grid gap-6 sm:mt-6 lg:mt-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <aside class="min-w-0">
        <button type="button" class="flex w-full items-center justify-between gap-3 rounded-ctl bg-tint px-4 py-3 font-semibold lg:hidden" :aria-expanded="filtersOpen" aria-controls="filter-panel" @click="filtersOpen = !filtersOpen">
          <span class="inline-flex min-w-0 items-center gap-2"><SlidersHorizontal class="h-4 w-4 shrink-0" aria-hidden /> {{ t('discover.events.filters.title') }}</span>
          <X v-if="filtersOpen" class="h-4 w-4 shrink-0" aria-hidden />
        </button>
        <div id="filter-panel" class="mt-4 space-y-6 lg:sticky lg:top-24 lg:mt-0 lg:block" :class="filtersOpen ? 'block' : 'hidden'">
          <fieldset class="min-w-0">
            <legend class="mb-2 text-sm font-medium">{{ t('discover.events.filters.city') }}</legend>
            <UiAppSelect v-model="city" :options="cityOptions" :label="t('discover.events.filters.city')" size="sm" />
          </fieldset>
          <fieldset class="min-w-0">
            <legend class="mb-2 text-sm font-medium">{{ t('discover.events.filters.date') }}</legend>
            <div class="flex flex-wrap gap-2">
              <button type="button" :aria-pressed="!filters.when && !rangeOpen" :class="[pill, !filters.when && !rangeOpen ? on : off]" @click="rangeOpen = false; set({ when: '', from: '', to: '' })">{{ t('discover.events.filters.anyDate') }}</button>
              <button v-for="w in WHEN_PRESETS" :key="w" type="button" :aria-pressed="filters.when === w" :class="[pill, filters.when === w ? on : off]" @click="set({ when: filters.when === w ? '' : w, from: '', to: '' })">{{ t(`search.date.${whenKeys[w]}`) }}</button>
              <button type="button" :aria-pressed="rangeOpen" :aria-expanded="rangeOpen" aria-controls="filter-range" :class="[pill, rangeOpen ? on : off]" @click="rangeOpen = !rangeOpen; if (filters.when || ranged) set({ when: '', from: '', to: '' })">{{ t('discover.events.filters.pickDates') }}</button>
            </div>
            <div v-if="rangeOpen" id="filter-range" class="mt-3 grid gap-3">
              <div class="min-w-0"><p class="mb-1 text-xs text-mute">{{ t('discover.events.filters.from') }}</p><UiAppDatePicker :model-value="filters.from" :label="t('discover.events.filters.from')" :min="today" @update:model-value="setFrom" /></div>
              <div class="min-w-0"><p class="mb-1 text-xs text-mute">{{ t('discover.events.filters.to') }}</p><UiAppDatePicker :model-value="filters.to" :label="t('discover.events.filters.to')" :min="filters.from || today" @update:model-value="setTo" /></div>
            </div>
          </fieldset>
          <fieldset class="min-w-0">
            <legend class="mb-2 text-sm font-medium">{{ t('discover.events.filters.format') }}</legend>
            <div class="flex flex-wrap gap-2">
              <button v-for="[v, l] in formatOptions" :key="v" type="button" :aria-pressed="filters.format === v" :class="[pill, filters.format === v ? on : off]" @click="set({ format: v })">{{ l }}</button>
            </div>
          </fieldset>
          <label class="flex items-center gap-3 text-sm font-medium"><input type="checkbox" class="h-5 w-5 shrink-0 accent-[var(--brand)]" :checked="filters.free" @change="set({ free: ($event.target as HTMLInputElement).checked })" /> {{ t('discover.events.filters.freeOnly') }}</label>
        </div>
      </aside>

      <section class="min-w-0" aria-labelledby="results-h">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-ink pb-3">
          <h1 id="results-h" class="min-w-0 font-display text-4xl font-semibold [overflow-wrap:anywhere] sm:text-5xl">{{ active ? t('discover.events.results') : t('discover.events.allUpcoming') }}</h1>
          <p class="meta" aria-live="polite">{{ pending ? t('common.loading') : failed ? '' : hasMore ? t('discover.events.countMore', { n: fmtNumber(items.length) }) : t('discover.events.count', items.length) }}</p>
        </div>
        <div v-if="chips.length" class="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span v-if="understood" class="inline-flex items-center gap-2 text-mute"><BrandBoris :size="22" :thinking="pending" /> {{ pending ? t('discover.events.thinking') : t('discover.events.understood') }}</span>
          <span v-else class="sr-only">{{ t('discover.events.filters.active') }}</span>
          <button v-for="c in chips" :key="c.id" type="button" class="inline-flex max-w-full items-center gap-1.5 min-h-10 rounded-tag bg-tint py-2 pl-3 pr-2.5 font-medium text-ink-2 transition-colors duration-150 hover:bg-tint-2" :aria-label="t('discover.events.filters.remove', { filter: c.label })" @click="remove(c)"><span class="truncate">{{ c.label }}</span><X class="h-3.5 w-3.5 shrink-0" aria-hidden /></button>
          <button type="button" class="px-1 py-1.5 font-medium text-brand-ink underline-offset-4 hover:underline" @click="clearAll">{{ t('discover.events.filters.clearAll') }}</button>
        </div>
        <p class="mt-2 text-xs text-mute">{{ t('discover.events.sorted') }}</p>

        <div v-if="pending" class="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true"><EventCardSkeleton v-for="n in 6" :key="n" /></div>
        <div v-else-if="failed" class="mt-8 rounded-panel bg-tint p-8 text-center sm:p-10" role="alert">
          <h2 class="font-display text-2xl font-semibold">{{ t('discover.events.error.title') }}</h2>
          <p class="mx-auto mt-2 max-w-md text-mute">{{ t('discover.events.error.body') }}</p>
          <UiAppButton variant="night" class="mt-6" @click="feed.retry()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('common.retry') }}</UiAppButton>
        </div>
        <template v-else-if="items.length">
          <div class="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3"><EventCard v-for="e in items" :key="e.id" :event="e" /></div>
          <div v-if="hasMore || moreFailed" class="mt-10 text-center">
            <p v-if="moreFailed" class="mb-3 text-sm text-bad" role="alert">{{ t('discover.events.moreFailed') }}</p>
            <UiAppButton variant="outline" :disabled="loadingMore" @click="feed.loadMore()">{{ loadingMore ? t('common.loading') : moreFailed ? t('common.retry') : t('discover.events.loadMore') }}</UiAppButton>
          </div>
        </template>
        <div v-else-if="active" class="mt-8 rounded-panel bg-tint p-8 text-center sm:p-10">
          <BrandBoris :size="72" class="mx-auto" />
          <h2 class="mt-4 font-display text-2xl font-semibold">{{ t('discover.events.empty.title') }}</h2>
          <p class="mx-auto mt-2 max-w-md text-mute">{{ t('discover.events.empty.body') }}</p>
          <UiAppButton variant="night" class="mt-6" @click="clearAll">{{ t('discover.events.filters.clearAll') }}</UiAppButton>
          <p class="mx-auto mt-6 max-w-md text-sm text-mute">{{ t('discover.events.empty.host') }} <NuxtLink :to="localePath('/organizer')" class="font-medium text-ink underline underline-offset-4 hover:text-brand-ink">{{ t('discover.home.organizer.cta') }}</NuxtLink></p>
        </div>
        <div v-else class="mt-8 rounded-panel bg-tint p-8 text-center sm:p-10">
          <BrandBoris :size="72" class="mx-auto" />
          <h2 class="mt-4 font-display text-2xl font-semibold">{{ t('discover.events.none.title') }}</h2>
          <p class="mx-auto mt-2 max-w-md text-mute">{{ t('discover.events.none.body') }}</p>
          <UiAppButton :to="localePath('/organizer')" class="mt-6">{{ t('discover.home.organizer.cta') }}</UiAppButton>
        </div>
      </section>
    </div>
  </div>
</template>
