<script setup lang="ts">
import { SlidersHorizontal, X, WifiOff } from 'lucide-vue-next'
import { categories, cities } from '~/data/events'
import type { Category, EventFormat, ParsedQuery } from '~/types'

useHead({ title: 'Discover events · Lykpass' })
const route = useRoute()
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
const gap = (a: { endsAt: string }, b: { startsAt: string }) => { const m = Math.round((+new Date(b.startsAt) - +new Date(a.endsAt)) / 60000); return m >= 1440 ? `${Math.round(m / 1440)} day${Math.round(m / 1440) === 1 ? '' : 's'} later` : `${Math.floor(m / 60)} h ${m % 60} min later` }
const submit = async (v: string) => {
  thinking.value = true
  await router.push({ path: '/events', query: { q: v } })
  setTimeout(() => (thinking.value = false), 650)
}
const addFollow = (f: string) => { follow.value = [...follow.value, f]; thinking.value = true; setTimeout(() => (thinking.value = false), 500) }
const clearAll = () => { category.value = ''; city.value = ''; format.value = ''; maxPrice.value = null; parking.value = false; follow.value = [] }
const hasManual = computed(() => !!(category.value || city.value || format.value || maxPrice.value !== null || parking.value || follow.value.length))
const cityOptions = [{ value: '', label: 'Anywhere' }, ...cities.map((c) => ({ value: c as string, label: c as string }))]
const sigClass = 'inline-flex items-center rounded-full bg-tint px-3 py-1.5 text-sm font-medium text-ink-2'
</script>

<template>
  <div class="mx-auto max-w-[78rem] px-5 pb-8 pt-10 sm:px-8">
    <div class="mx-auto max-w-3xl">
      <AskBar v-model="q" size="md" @submit="submit" />
      <div class="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span class="inline-flex items-center gap-2 text-mute"><BrandBoron :size="22" :thinking="thinking" /> {{ thinking ? 'Reading your request…' : aiOn ? 'Boron understood:' : 'Standard search' }}</span>
        <template v-if="aiOn">
          <span v-for="s in effective.signals" :key="s.label + s.kind" :class="sigClass">{{ s.label }}</span>
          <span v-if="!effective.signals.length && q" class="text-mute">Showing keyword matches.</span>
        </template>
      </div>
      <UiCollapse v-if="aiOn && q" id="refine-suggestions" title="Refine your search" class="mt-4" ai>
        <div class="flex flex-wrap gap-2"><button v-for="f in ['Cheaper', 'Somewhere with parking', 'Online only', 'Plan my weekend']" :key="f" type="button" class="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium hover:bg-tint" @click="f === 'Online only' ? (format = 'online') : f === 'Plan my weekend' ? (plan = true) : addFollow(f.toLowerCase())">{{ f }}</button></div>
      </UiCollapse>
    </div>

    <div v-if="!aiOn" class="mx-auto mt-6 flex max-w-3xl items-start gap-3 rounded-2xl bg-warn-tint p-4 text-sm text-warn" role="status">
      <WifiOff class="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>{{ flags.search ? "AI search is unavailable right now, so you're seeing standard keyword and filter results." : 'AI search is switched off right now, so you\'re seeing standard keyword and filter results.' }} Booking works as normal.</p>
    </div>

    <div class="mt-10 grid gap-8 lg:grid-cols-[17rem_1fr]">
      <aside>
        <button type="button" class="flex w-full items-center justify-between rounded-full bg-tint px-5 py-3 font-semibold lg:hidden" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
          <span class="inline-flex items-center gap-2"><SlidersHorizontal class="h-4 w-4" aria-hidden /> Filters</span>
          <X v-if="filtersOpen" class="h-4 w-4" aria-hidden />
        </button>
        <div class="mt-4 space-y-6 lg:mt-0 lg:block lg:sticky lg:top-28" :class="filtersOpen ? 'block' : 'hidden'">
          <fieldset>
            <legend class="mb-2 text-sm font-semibold">Category</legend>
            <div class="flex flex-wrap gap-2">
              <button v-for="c in categories" :key="c" type="button" :aria-pressed="category === c" class="rounded-full px-3.5 py-2 text-sm font-medium transition-colors"
                :class="category === c ? 'bg-brand text-on-brand' : 'bg-tint text-ink hover:bg-tint-2'" @click="category = category === c ? '' : c">{{ c }}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend class="mb-2 text-sm font-semibold">City</legend>
            <UiAppSelect v-model="city" :options="cityOptions" label="City" size="sm" />
          </fieldset>
          <fieldset>
            <legend class="mb-2 text-sm font-semibold">Format</legend>
            <div class="flex gap-2">
              <button v-for="[v, l] in [['', 'Any'], ['in-person', 'In person'], ['online', 'Online']]" :key="v" type="button" :aria-pressed="format === v" class="rounded-full px-3.5 py-2 text-sm font-medium"
                :class="format === v ? 'bg-brand text-on-brand' : 'bg-tint hover:bg-tint-2'" @click="format = v as EventFormat | ''">{{ l }}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend class="mb-2 flex justify-between text-sm font-semibold"><span>Max price</span><span class="tabular text-brand-ink">{{ (maxPrice ?? effective.maxPrice) === undefined ? 'Any' : naira(maxPrice ?? effective.maxPrice!) }}</span></legend>
            <input type="range" min="0" max="150000" step="1000" :value="maxPrice ?? effective.maxPrice ?? 150000" class="w-full accent-[var(--brand)]" aria-label="Maximum price in naira" @input="maxPrice = Number(($event.target as HTMLInputElement).value)" />
          </fieldset>
          <label class="flex items-center gap-3 text-sm font-medium"><input v-model="parking" type="checkbox" class="h-5 w-5 accent-[var(--brand)]" /> Parking available</label>
          <button v-if="hasManual" type="button" class="text-sm font-semibold text-brand-ink hover:underline" @click="clearAll">Clear filters</button>
          <label class="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-line p-3 text-xs text-mute">
            <span>Prototype: simulate AI outage</span>
            <input type="checkbox" :checked="outage" class="h-4 w-4 accent-[var(--brand)]" @change="outage = ($event.target as HTMLInputElement).checked" />
          </label>
        </div>
      </aside>

      <section aria-live="polite" aria-labelledby="results-h">
        <div class="flex items-baseline justify-between">
          <h1 id="results-h" class="font-display text-2xl font-extrabold sm:text-3xl">{{ q ? 'Results' : 'All upcoming events' }}</h1>
          <p class="tabular text-sm text-mute">{{ hits.length }} {{ hits.length === 1 ? 'event' : 'events' }}</p>
        </div>
        <p v-if="aiOn && q" class="mt-1 text-xs text-mute">Ranked with AI. Facts shown come from each event's record.</p>
        <section v-if="itinerary.length" class="mt-6 rounded-[var(--radius-panel)] bg-tint p-5 sm:p-6" aria-labelledby="plan-h">
          <div class="flex flex-wrap items-center justify-between gap-2"><h2 id="plan-h" class="font-display text-xl font-bold">Your plan</h2><div class="flex items-center gap-3"><UiAiLabel /><button v-if="plan" type="button" class="text-sm font-semibold text-brand-ink hover:underline" @click="plan = false">Hide</button></div></div>
          <p class="mt-1 text-sm text-mute">The best matches in time order, with at least 90 minutes between events. Every time and price is from the event itself.</p>
          <ol class="mt-4 space-y-2"><template v-for="(e, i) in itinerary" :key="e.id"><li v-if="i" class="pl-4 text-xs text-mute">{{ gap(itinerary[i - 1]!, e) }}</li><li><NuxtLink :to="`/events/${e.slug}`" class="flex items-center gap-4 rounded-2xl bg-surface p-3.5 ring-1 ring-line transition-shadow hover:shadow-soft"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand font-display font-bold text-on-brand">{{ i + 1 }}</span><span class="min-w-0 flex-1"><span class="block truncate font-semibold">{{ e.title }}</span><span class="block text-sm text-mute">{{ fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'short' }) }}, {{ fmtTime(e.startsAt) }} to {{ fmtTime(e.endsAt) }} · {{ e.venue }}</span></span><span class="tabular text-sm font-semibold">{{ priceFrom(e.tiers) === null ? 'Sold out' : naira(priceFrom(e.tiers)!) }}</span></NuxtLink></li></template></ol>
        </section>
        <div v-if="hits.length" class="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          <EventCard v-for="h in hits" :key="h.event.id" :event="h.event" :reasons="h.reasons" />
        </div>
        <div v-else class="mt-8 rounded-[var(--radius-panel)] bg-tint p-10 text-center">
          <BrandBoron :size="72" class="mx-auto" />
          <h2 class="mt-4 font-display text-2xl font-bold">No events match all of that</h2>
          <p class="mx-auto mt-2 max-w-md text-mute">Nothing available meets every filter. Try a higher budget, a wider date or fewer filters.</p>
          <UiAppButton variant="night" class="mt-6" @click="clearAll">Clear filters</UiAppButton>
        </div>
      </section>
    </div>
  </div>
</template>
