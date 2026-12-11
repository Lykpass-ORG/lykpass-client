<script setup lang="ts">
import { events, categories } from '~/data/events'
import { isListed, isOver } from '~/composables/useEventOps'
import type { ApiEvent, ApiEventCity } from '~/utils/api'
const { t, locale, localeProperties } = useI18n()
const localePath = useLocalePath()
const abs = useAbsoluteUrl()
usePageSeo(() => ({
  title: t('seo.home.title'),
  description: t('seo.home.description'),
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': 'https://lykpass.com/#organization',
      name: 'Lykpass',
      url: 'https://lykpass.com',
      logo: abs('/brand/lykpass-icon-512.png'),
      description: t('seo.org.description'),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Lykpass',
      url: abs(localePath('/')),
      inLanguage: localeProperties.value.language,
      publisher: { '@id': 'https://lykpass.com/#organization' },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${abs(localePath('/events'))}?q={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
  ],
}))
const router = useRouter()
const api = useApi()
const aiFlags = useAiFlags()
// A sentence is read into the catalogue's filters (the cities with events help it spot a city); with AI search off the words are searched as typed.
const go = async (text: string) => {
  const cities = aiFlags.value.search ? await api.get<ApiEventCity[]>('/events/cities').then((r) => r.data.map((c) => c.city)).catch(() => [] as string[]) : []
  await router.push(localePath({ path: '/events', query: filtersQuery(aiFlags.value.search ? parseAsk(text, cities) : { ...noFilters(), q: text.slice(0, 80) }) }))
}
const prompts = computed(() => [t('discover.home.prompts.rooftop'), t('discover.home.prompts.abuja'), t('discover.home.prompts.online'), t('discover.home.prompts.chill')])
const grounded = computed(() => ['plain', 'real', 'live', 'control'].map((id) => ({ id })).map((g) => ({ ...g, title: t(`discover.home.grounded.${g.id}.title`), body: t(`discover.home.grounded.${g.id}.body`) })))
const privacy = usePrivacy()
const forYou = computed(() => {
  if (!aiFlags.value.personalization || !privacy.value.personalization || !privacy.value.interests.length) return []
  return events.filter((e) => isListed(e) && !isOver(e)).map((e) => {
    const hay = `${e.title} ${e.summary} ${e.tags.join(' ')} ${e.category}`.toLowerCase()
    const hit = privacy.value.interests.filter((i) => hay.includes(i))
    return { e, reasons: hit.map((i) => t('discover.home.forYou.because', { interest: interestLabel(i) })).slice(0, 2), n: hit.length }
  }).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 3)
})
// What is on next comes straight from the API (soonest first), so it is right however large the catalogue grows.
const { readUpcoming } = useEvents()
// If the API can't be reached the lists are left out: the rest of the page still stands.
// Read again when the language changes: the API translates the events' texts into the page's language.
const { data: next } = await useAsyncData<ApiEvent[] | null>(`home-upcoming:${locale.value}`, () => readUpcoming().catch(() => null), { watch: [locale] })
const upcoming = computed(() => (next.value ?? []).map(toLykEvent).filter((e) => !isOver(e)))
const featured = computed(() => [...upcoming.value].sort((a, b) => b.popularity - a.popularity).slice(0, 3))
const soon = computed(() => upcoming.value.slice(0, 6))
</script>

<template>
  <div>
    <!-- The hero is one photograph from edge to edge; the words sit on its dark side. -->
    <section class="on-ink relative isolate overflow-hidden bg-night text-white">
      <img src="/images/festival-stage.jpg" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div class="absolute inset-0 -z-10 bg-night/55" />
      <div class="absolute inset-0 -z-10 bg-gradient-to-r from-night via-night/70 to-night/0" />
      <div class="mx-auto flex min-h-[min(42rem,calc(100svh-4rem))] max-w-[78rem] flex-col justify-end px-5 pb-12 pt-20 sm:px-8 sm:pb-16">
        <div class="max-w-2xl">
          <h1 class="hero-rise font-display text-[3.25rem] font-semibold leading-[0.92] sm:text-7xl lg:text-[5.5rem]">{{ t('discover.home.hero.title') }}</h1>
          <p class="hero-rise mt-5 max-w-xl text-lg leading-7 text-white/80" style="animation-delay: 60ms">{{ t('discover.home.hero.sub') }}</p>
          <div class="hero-rise mt-8" style="animation-delay: 120ms">
            <p class="mb-2 flex items-center gap-2 text-sm font-medium text-white/90"><BrandBoris :size="24" track /> {{ t('discover.home.hero.eyebrow') }}</p>
            <AskBar @submit="go" />
            <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-0">
              <li v-for="p in prompts" :key="p">
                <button type="button" class="min-h-10 rounded-tag py-2 text-left text-sm text-white/75 underline decoration-white/30 underline-offset-4 transition-colors duration-150 hover:text-white hover:decoration-white" @click="go(p)">{{ p }}</button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-[78rem] px-5 sm:px-8" aria-labelledby="cats">
      <h2 id="cats" class="sr-only">{{ t('discover.home.categories') }}</h2>
      <div class="hide-scrollbar -mx-5 flex gap-7 overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0">
        <NuxtLink v-for="c in categories" :key="c" :to="localePath({ path: '/events', query: { category: categorySlug(c) } })" class="-mb-px shrink-0 border-b-2 border-transparent py-4 text-[0.95rem] font-medium text-mute transition-colors duration-150 hover:border-brand hover:text-ink">{{ categoryLabel(c) }}</NuxtLink>
      </div>
    </section>

    <ClientOnly>
    <section v-if="forYou.length" class="mx-auto mt-16 max-w-[78rem] px-5 sm:px-8" aria-labelledby="fy">
      <div class="flex items-end justify-between gap-4 border-t-2 border-ink pt-4"><h2 id="fy" class="font-display text-4xl font-semibold sm:text-5xl">{{ t('discover.home.forYou.title') }}</h2><NuxtLink :to="localePath('/privacy')" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('discover.home.forYou.edit') }}</NuxtLink></div>
      <div class="mt-8 grid gap-6 md:grid-cols-3"><EventCard v-for="f in forYou" :key="f.e.id" :event="f.e" :reasons="f.reasons" /></div>
    </section>
    <section v-else-if="!privacy.personalization && aiFlags.personalization" class="mx-auto mt-10 max-w-[78rem] px-5 sm:px-8" :aria-label="t('discover.home.personalize.label')">
      <div class="flex flex-col items-start justify-between gap-4 rounded-card bg-tint p-5 sm:flex-row sm:items-center">
        <p class="flex items-center gap-3"><BrandBoris :size="36" /><span><span class="block font-medium">{{ t('discover.home.personalize.title') }}</span><span class="text-sm text-mute">{{ t('discover.home.personalize.body') }}</span></span></p>
        <UiAppButton :to="localePath('/privacy')" variant="outline">{{ t('discover.home.personalize.cta') }}</UiAppButton>
      </div>
    </section>

    </ClientOnly>

    <!-- Nothing coming up yet: say so once, and ask the people who can change that. -->
    <section v-if="next && !upcoming.length" class="mx-auto mt-16 max-w-[78rem] px-5 sm:px-8" aria-labelledby="none">
      <div class="rounded-panel bg-tint p-8 text-center sm:p-12">
        <BrandBoris :size="72" class="mx-auto" />
        <h2 id="none" class="mt-4 font-display text-3xl font-semibold sm:text-4xl">{{ t('discover.events.none.title') }}</h2>
        <p class="mx-auto mt-2 max-w-md text-mute">{{ t('discover.events.none.body') }}</p>
        <UiAppButton :to="localePath('/organizer')" class="mt-6">{{ t('discover.home.organizer.cta') }}</UiAppButton>
      </div>
    </section>
    <template v-else-if="next">
    <section class="mx-auto mt-16 max-w-[78rem] px-5 sm:px-8" aria-labelledby="pop">
      <div class="flex items-end justify-between gap-4 border-t-2 border-ink pt-4">
        <h2 id="pop" class="font-display text-4xl font-semibold sm:text-5xl">{{ t('discover.home.popular') }}</h2>
        <NuxtLink :to="localePath('/events')" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('discover.home.seeAll') }}</NuxtLink>
      </div>
      <div class="mt-8 grid gap-6 md:grid-cols-3">
        <EventCard v-for="e in featured" :key="e.id" :event="e" />
      </div>
    </section>

    <!-- The listings: what is on next, set like a gig guide rather than a second grid of cards. -->
    <section class="mx-auto mt-24 max-w-[78rem] px-5 sm:px-8" aria-labelledby="soon">
      <div class="border-t-2 border-ink pt-4"><h2 id="soon" class="font-display text-4xl font-semibold sm:text-5xl">{{ t('discover.home.soon') }}</h2></div>
      <div class="mt-6 border-t border-line">
        <EventRow v-for="e in soon" :key="e.id" :event="e" />
      </div>
    </section>
    </template>

    <section class="mx-auto mt-24 max-w-[78rem] px-5 sm:px-8" aria-labelledby="grounded">
      <div class="grid gap-x-16 gap-y-8 border-t-2 border-ink pt-4 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <h2 id="grounded" class="font-display text-4xl font-semibold sm:text-6xl">{{ t('discover.home.grounded.title') }}</h2>
          <p class="mt-5 max-w-md font-medium">{{ t('discover.home.grounded.eyebrow') }}</p>
          <p class="mt-2 max-w-md text-mute">{{ t('discover.home.grounded.body') }}</p>
        </div>
        <dl class="lg:pt-2">
          <div v-for="(g, i) in grounded" :key="g.id" class="grid gap-x-6 gap-y-1 border-line py-4 sm:grid-cols-[11rem_minmax(0,1fr)]" :class="i ? 'border-t' : ''">
            <dt class="font-medium">{{ g.title }}</dt>
            <dd class="text-mute">{{ g.body }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="on-ink mt-24 bg-night text-white">
      <div class="relative mx-auto max-w-[78rem] overflow-hidden px-5 py-16 sm:px-8 sm:py-20">
        <div class="relative max-w-xl">
          <h2 class="font-display text-5xl font-semibold sm:text-6xl">{{ t('discover.home.organizer.title') }}</h2>
          <p class="mt-4 text-mute-on-ink">{{ t('discover.home.organizer.body') }}</p>
          <UiAppButton :to="localePath('/organizer')" size="lg" class="mt-8">{{ t('discover.home.organizer.cta') }}</UiAppButton>
        </div>
        <BrandBoris :size="150" grounded track class="absolute -bottom-2 right-6 hidden sm:block lg:right-16 lg:h-[220px] lg:w-[220px]" />
      </div>
    </section>
  </div>
</template>
