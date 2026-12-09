<script setup lang="ts">
import { SlidersHorizontal, X, WifiOff } from 'lucide-vue-next'
import { categories, cities, events } from '~/data/events'
import { isOver, isPublic } from '~/composables/useEventOps'
import type { Category, EventFormat, ParsedQuery } from '~/types'

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const abs = useAbsoluteUrl()
const upcomingPublic = () => events.filter((e) => isPublic(e) && !isOver(e)).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
// The canonical is always the plain /events page (search queries are not separate pages to index).
usePageSeo(() => ({
  title: route.query.q ? t('seo.events.searchTitle', { q: String(route.query.q).slice(0, 60) }) : t('seo.events.title'),
  description: t('seo.events.description'),
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: upcomingPublic().map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(localePath(`/events/${e.slug}`)), name: e.title })),
  },
}))
const router = useRouter()

const q = ref(String(route.query.q ?? ''))
const flags = useAiFlags()
const outage = ref(false)
// Search falls back to standard keyword and filter results when an admin switches AI search off, or on an outage.
const aiOn = computed(() => flags.value.search && !outage.value)
const category = ref<Category | ''>((route.query.category as Category) ?? '')
const city = ref('')
const format = ref<EventFormat | ''>('')
const maxPrice = ref<number | null>(null)
const parking = ref(false)
const follow = ref<string[]>([])
const thinking = ref(false)
const filtersOpen = ref(false)

watch(() => route.query, (r) => {
  q.value = String(r.q ?? '')
  category.value = (r.category as Category) ?? ''
  follow.value = []
})

const base = computed<ParsedQuery>(() => {
  let p = aiOn.value
    ? parseQuery(q.value)
    : { raw: q.value, keywords: q.value.toLowerCase().split(/\s+/).filter((w) => w.length > 2), signals: [], strict: true }
  for (const f of follow.value) p = refine(p, f)
  return p
})
const effective = computed<ParsedQuery>(() => ({
  ...base.value,
  category: (category.value || base.value.category) as Category | undefined,
  city: city.value || base.value.city,
  format: (format.value || base.value.format) as EventFormat | undefined,
  maxPrice: maxPrice.value ?? base.value.maxPrice,
  parking: parking.value || base.value.parking,
}))
const hits = computed(() => {
  const r = searchEvents(effective.value)
  // Standard (keyword) search shows plain matches; AI reasons are only shown in AI mode.
  return aiOn.value ? r : r.map((h) => ({ ...h, reasons: [] }))
})

const plan = ref(false)
const wantsPlan = computed(() => aiOn.value && (plan.value || /\b(plan|itinerary)\b/i.test(q.value)))
/** A simple itinerary: the best matches in time order, with at least 90 minutes between events. */
const itinerary = computed(() => {
  if (!wantsPlan.value) return []
  const sorted = hits.value.map((h) => h.event).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
  const out: typeof sorted = []
  for (const e of sorted) { const last = out[out.length - 1]; if (!last || +new Date(e.startsAt) >= +new Date(last.endsAt) + 90 * 60000) out.push(e); if (out.length === 4) break }
  return out
})
const gap = (a: { endsAt: string }, b: { startsAt: string }) => { const m = Math.round((+new Date(b.startsAt) - +new Date(a.endsAt)) / 60000); return m >= 1440 ? t('discover.events.plan.daysLater', Math.round(m / 1440)) : t('discover.events.plan.hoursLater', { h: Math.floor(m / 60), m: m % 60 }) }
const submit = async (v: string) => {
  thinking.value = true
  await router.push(localePath({ path: '/events', query: { q: v } }))
  setTimeout(() => (thinking.value = false), 650)
}
const addFollow = (f: string) => { follow.value = [...follow.value, f]; thinking.value = true; setTimeout(() => (thinking.value = false), 500) }
const clearAll = () => { category.value = ''; city.value = ''; format.value = ''; maxPrice.value = null; parking.value = false; follow.value = [] }
const hasManual = computed(() => !!(category.value || city.value || format.value || maxPrice.value !== null || parking.value || follow.value.length))
const cityOptions = computed(() => [{ value: '', label: t('discover.events.filters.anywhere') }, ...cities.map((c) => ({ value: c as string, label: c as string }))])
const formatOptions = computed(() => [['', t('discover.events.filters.any')], ['in-person', formatLabel('in-person')], ['online', formatLabel('online')]] as const)
// Follow-ups are passed to the parser in English so they behave the same in every language; only the labels are translated.
const refineOptions = computed(() => [
  { id: 'cheaper', label: t('discover.events.refine.cheaper') },
  { id: 'parking', label: t('discover.events.refine.parking') },
  { id: 'online', label: t('discover.events.refine.online') },
  { id: 'plan', label: t('discover.events.refine.plan') },
])
const applyRefine = (id: string) => { if (id === 'online') format.value = 'online'; else if (id === 'plan') plan.value = true; else addFollow(id === 'cheaper' ? 'cheaper' : 'somewhere with parking') }
const sigClass = 'inline-flex items-center rounded-tag bg-tint px-3 py-1.5 text-sm font-medium text-ink-2'
</script>

<template>
  <div class="mx-auto max-w-[78rem] px-5 pb-8 pt-8 sm:px-8">
    <div class="mx-auto max-w-3xl">
      <AskBar v-model="q" size="md" @submit="submit" />
      <div class="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span class="inline-flex items-center gap-2 text-mute"><BrandBoris :size="22" :thinking="thinking" /> {{ thinking ? t('discover.events.thinking') : aiOn ? t('discover.events.understood') : t('discover.events.standard') }}</span>
        <template v-if="aiOn">
          <span v-for="s in effective.signals" :key="s.label + s.kind" :class="sigClass">{{ s.label }}</span>
          <span v-if="!effective.signals.length && q" class="text-mute">{{ t('discover.events.keywordMatches') }}</span>
        </template>
      </div>
      <UiCollapse v-if="aiOn && q" id="refine-suggestions" :title="t('discover.events.refine.title')" class="mt-4" ai>
        <div class="flex flex-wrap gap-2"><button v-for="f in refineOptions" :key="f.id" type="button" class="rounded-tag border border-line bg-surface px-3.5 py-1.5 text-sm font-medium hover:bg-tint" @click="applyRefine(f.id)">{{ f.label }}</button></div>
      </UiCollapse>
    </div>

    <div v-if="!aiOn" class="mx-auto mt-6 flex max-w-3xl items-start gap-3 rounded-card bg-warn-tint p-4 text-sm text-warn" role="status">
      <WifiOff class="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>{{ flags.search ? t('discover.events.aiUnavailable') : t('discover.events.aiOff') }} {{ t('discover.events.bookingNormal') }}</p>
    </div>

    <div class="mt-10 grid gap-8 lg:grid-cols-[17rem_1fr]">
      <aside>
        <button type="button" class="flex w-full items-center justify-between rounded-ctl bg-tint px-5 py-3 font-semibold lg:hidden" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
          <span class="inline-flex items-center gap-2"><SlidersHorizontal class="h-4 w-4" aria-hidden /> {{ t('discover.events.filters.title') }}</span>
          <X v-if="filtersOpen" class="h-4 w-4" aria-hidden />
        </button>
        <div class="mt-4 space-y-6 lg:mt-0 lg:block lg:sticky lg:top-24" :class="filtersOpen ? 'block' : 'hidden'">
          <fieldset>
            <legend class="mb-2 text-sm font-medium">{{ t('discover.events.filters.category') }}</legend>
            <div class="flex flex-wrap gap-2">
              <button v-for="c in categories" :key="c" type="button" :aria-pressed="category === c" class="rounded-ctl px-3 py-1.5 text-sm transition-colors duration-150"
                :class="category === c ? 'bg-pick text-on-pick' : 'bg-tint text-ink hover:bg-tint-2'" @click="category = category === c ? '' : c">{{ categoryLabel(c) }}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend class="mb-2 text-sm font-medium">{{ t('discover.events.filters.city') }}</legend>
            <UiAppSelect v-model="city" :options="cityOptions" :label="t('discover.events.filters.city')" size="sm" />
          </fieldset>
          <fieldset>
            <legend class="mb-2 text-sm font-medium">{{ t('discover.events.filters.format') }}</legend>
            <div class="flex gap-2">
              <button v-for="[v, l] in formatOptions" :key="v" type="button" :aria-pressed="format === v" class="rounded-ctl px-3 py-1.5 text-sm transition-colors duration-150"
                :class="format === v ? 'bg-pick text-on-pick' : 'bg-tint hover:bg-tint-2'" @click="format = v as EventFormat | ''">{{ l }}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend class="mb-2 flex w-full justify-between gap-2 text-sm font-semibold"><span>{{ t('discover.events.filters.maxPrice') }}</span><span class="tabular text-brand-ink">{{ (maxPrice ?? effective.maxPrice) === undefined ? t('discover.events.filters.any') : naira(maxPrice ?? effective.maxPrice!) }}</span></legend>
            <input type="range" min="0" max="150000" step="1000" :value="maxPrice ?? effective.maxPrice ?? 150000" class="w-full accent-[var(--brand)]" :aria-label="t('discover.events.filters.maxPriceLabel')" @input="maxPrice = Number(($event.target as HTMLInputElement).value)" />
          </fieldset>
          <label class="flex items-center gap-3 text-sm font-medium"><input v-model="parking" type="checkbox" class="h-5 w-5 accent-[var(--brand)]" /> {{ t('discover.events.filters.parking') }}</label>
          <button v-if="hasManual" type="button" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="clearAll">{{ t('discover.events.filters.clear') }}</button>
          <label class="flex items-center justify-between gap-3 rounded-card border border-dashed border-line p-3 text-xs text-mute">
            <span>{{ t('discover.events.filters.simulateOutage') }}</span>
            <input type="checkbox" :checked="outage" class="h-4 w-4 accent-[var(--brand)]" @change="outage = ($event.target as HTMLInputElement).checked" />
          </label>
        </div>
      </aside>

      <section aria-live="polite" aria-labelledby="results-h">
        <div class="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
          <h1 id="results-h" class="font-display text-4xl font-semibold sm:text-5xl">{{ q ? t('discover.events.results') : t('discover.events.allUpcoming') }}</h1>
          <p class="meta shrink-0">{{ t('discover.events.count', hits.length) }}</p>
        </div>
        <p v-if="aiOn && q" class="mt-1 text-xs text-mute">{{ t('discover.events.rankedNote') }}</p>
        <section v-if="itinerary.length" class="mt-6 rounded-panel bg-tint p-5 sm:p-6" aria-labelledby="plan-h">
          <div class="flex flex-wrap items-center justify-between gap-2"><h2 id="plan-h" class="font-display text-xl font-semibold">{{ t('discover.events.plan.title') }}</h2><div class="flex items-center gap-3"><UiAiLabel /><button v-if="plan" type="button" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="plan = false">{{ t('discover.events.plan.hide') }}</button></div></div>
          <p class="mt-1 text-sm text-mute">{{ t('discover.events.plan.intro') }}</p>
          <ol class="mt-4 space-y-2"><template v-for="(e, i) in itinerary" :key="e.id"><li v-if="i" class="pl-4 text-xs text-mute">{{ gap(itinerary[i - 1]!, e) }}</li><li><NuxtLink :to="localePath(`/events/${e.slug}`)" class="flex items-center gap-4 rounded-card bg-surface p-3.5 ring-1 ring-line transition-shadow hover:shadow-soft"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand font-display font-semibold text-on-brand">{{ i + 1 }}</span><span class="min-w-0 flex-1"><span class="block truncate font-semibold">{{ e.title }}</span><span class="block text-sm text-mute">{{ fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'short' }) }}, {{ t('discover.events.plan.timeRange', { start: fmtTime(e.startsAt), end: fmtTime(e.endsAt) }) }} · {{ e.venue }}</span></span><span class="tabular text-sm font-semibold">{{ priceFrom(e.tiers) === null ? t('site.card.soldOut') : naira(priceFrom(e.tiers)!) }}</span></NuxtLink></li></template></ol>
        </section>
        <div v-if="hits.length" class="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          <EventCard v-for="h in hits" :key="h.event.id" :event="h.event" :reasons="h.reasons" />
        </div>
        <div v-else class="mt-8 rounded-panel bg-tint p-10 text-center">
          <BrandBoris :size="72" class="mx-auto" />
          <h2 class="mt-4 font-display text-2xl font-semibold">{{ t('discover.events.empty.title') }}</h2>
          <p class="mx-auto mt-2 max-w-md text-mute">{{ t('discover.events.empty.body') }}</p>
          <UiAppButton variant="night" class="mt-6" @click="clearAll">{{ t('discover.events.filters.clear') }}</UiAppButton>
        </div>
      </section>
    </div>
  </div>
</template>
