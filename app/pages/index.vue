<script setup lang="ts">
import { ShieldCheck, Sparkles, Ticket, Radio, Wand2 } from 'lucide-vue-next'
import { events, categories } from '~/data/events'
import { isPublic } from '~/composables/useEventOps'
const { t, localeProperties } = useI18n()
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
const go = (q: string) => router.push(localePath({ path: '/events', query: { q } }))
const prompts = computed(() => [t('discover.home.prompts.rooftop'), t('discover.home.prompts.abuja'), t('discover.home.prompts.online'), t('discover.home.prompts.chill')])
const grounded = computed(() => [
  { id: 'plain', icon: Sparkles },
  { id: 'real', icon: Ticket },
  { id: 'live', icon: Radio },
  { id: 'control', icon: Wand2 },
].map((g) => ({ ...g, title: t(`discover.home.grounded.${g.id}.title`), body: t(`discover.home.grounded.${g.id}.body`) })))
const privacy = usePrivacy()
const aiFlags = useAiFlags()
const forYou = computed(() => {
  if (!aiFlags.value.personalization || !privacy.value.personalization || !privacy.value.interests.length) return []
  return events.filter((e) => isPublic(e) && !['ended', 'cancelled'].includes(e.status)).map((e) => {
    const hay = `${e.title} ${e.summary} ${e.tags.join(' ')} ${e.category}`.toLowerCase()
    const hit = privacy.value.interests.filter((i) => hay.includes(i))
    return { e, reasons: hit.map((i) => t('discover.home.forYou.because', { interest: i })).slice(0, 2), n: hit.length }
  }).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 3)
})
const featured = computed(() => events.filter(isPublic).sort((a, b) => b.popularity - a.popularity).slice(0, 3))
const soon = computed(() => events.filter((e) => isPublic(e) && !['ended', 'cancelled'].includes(e.status)).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt)).slice(0, 6))
</script>

<template>
  <div>
    <section class="px-3 pt-3 sm:px-5">
      <div class="on-ink relative mx-auto max-w-[78rem] overflow-hidden rounded-[2.2rem] bg-night px-5 pb-14 pt-14 text-white sm:px-10 sm:pb-20 sm:pt-20">
        <img src="/images/festival-stage.jpg" alt="" class="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div class="absolute inset-0 bg-gradient-to-b from-night/40 via-night/70 to-night" />
        <div class="relative mx-auto max-w-3xl text-center">
          <div class="mx-auto mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 py-1.5 pl-2 pr-4 text-sm font-medium backdrop-blur">
            <BrandBoris :size="26" track /> {{ t('discover.home.hero.eyebrow') }}
          </div>
          <h1 class="hero-rise font-display text-[2.6rem] font-extrabold leading-[0.98] sm:text-6xl lg:text-7xl">{{ t('discover.home.hero.title') }}</h1>
          <p class="hero-rise mx-auto mt-5 max-w-xl text-lg text-mute-on-ink" style="animation-delay: 120ms">{{ t('discover.home.hero.sub') }}</p>
          <div class="hero-rise mx-auto mt-8 max-w-2xl text-left" style="animation-delay: 240ms">
            <AskBar @submit="go" />
            <ul class="mt-4 flex flex-wrap justify-center gap-2">
              <li v-for="p in prompts" :key="p">
                <button type="button" class="rounded-full bg-white/10 px-3.5 py-2 text-sm text-white/90 backdrop-blur transition-colors hover:bg-white/20" @click="go(p)">{{ p }}</button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="mx-auto mt-16 max-w-[78rem] px-5 sm:px-8" aria-labelledby="cats">
      <h2 id="cats" class="sr-only">{{ t('discover.home.categories') }}</h2>
      <div class="hide-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
        <NuxtLink v-for="c in categories" :key="c" ":to="localePath({ path: '/events', query: { category: c } })" class="shrink-0 rounded-full bg-tint px-5 py-3 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-brand hover:text-on-brand">{{ categoryLabel(c) }}</NuxtLink>
      </div>
    </section>

    <ClientOnly>
    <section v-if="forYou.length" class="mx-auto mt-14 max-w-[78rem] px-5 sm:px-8" aria-labelledby="fy">
      <div class="flex items-end justify-between gap-4"><h2 id="fy" class="font-display text-3xl font-extrabold sm:text-4xl">{{ t('discover.home.forYou.title') }}</h2><NuxtLink :to="localePath('/privacy')" class="text-sm font-semibold text-brand-ink hover:underline">{{ t('discover.home.forYou.edit') }}</NuxtLink></div>
      <div class="mt-8 grid gap-6 md:grid-cols-3"><EventCard v-for="f in forYou" :key="f.e.id" :event="f.e" :reasons="f.reasons" /></div>
    </section>
    <section v-else-if="!privacy.personalization && aiFlags.personalization" class="mx-auto mt-14 max-w-[78rem] px-5 sm:px-8" :aria-label="t('discover.home.personalize.label')">
      <div class="flex flex-col items-start justify-between gap-4 rounded-[var(--radius-panel)] bg-tint p-6 sm:flex-row sm:items-center">
        <p class="flex items-center gap-3"><BrandBoris :size="36" /><span><span class="block font-semibold">{{ t('discover.home.personalize.title') }}</span><span class="text-sm text-mute">{{ t('discover.home.personalize.body') }}</span></span></p>
        <UiAppButton :to="localePath('/privacy')" variant="night">{{ t('discover.home.personalize.cta') }}</UiAppButton>
      </div>
    </section>

    </ClientOnly>

    <section class="mx-auto mt-14 max-w-[78rem] px-5 sm:px-8" aria-labelledby="pop">
      <div class="flex items-end justify-between gap-4">
        <h2 id="pop" class="font-display text-3xl font-extrabold sm:text-4xl">{{ t('discover.home.popular') }}</h2>
        <NuxtLink :to="localePath('/events')" class="text-sm font-semibold text-brand-ink hover:underline">{{ t('discover.home.seeAll') }}</NuxtLink>
      </div>
      <div class="mt-8 grid gap-6 md:grid-cols-3">
        <EventCard v-for="e in featured" :key="e.id" :event="e" />
      </div>
    </section>

    <section class="mx-auto mt-24 max-w-[78rem] px-5 sm:px-8" aria-labelledby="grounded">
      <div class="grid gap-8 rounded-[2.2rem] bg-tint p-6 sm:p-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <p class="inline-flex items-center gap-2 text-sm font-semibold text-brand-ink"><ShieldCheck class="h-4 w-4" aria-hidden /> {{ t('discover.home.grounded.eyebrow') }}</p>
          <h2 id="grounded" class="mt-3 font-display text-3xl font-extrabold sm:text-5xl">{{ t('discover.home.grounded.title') }}</h2>
          <p class="mt-4 max-w-md text-mute">{{ t('discover.home.grounded.body') }}</p>
        </div>
        <ul class="grid gap-3 sm:grid-cols-2">
          <li v-for="g in grounded" :key="g.id" class="rounded-3xl bg-surface p-5 ring-1 ring-line">
            <component :is="g.icon" class="h-5 w-5 text-brand-ink" aria-hidden />
            <h3 class="mt-3 font-display text-lg font-bold">{{ g.title }}</h3>
            <p class="mt-1 text-sm text-mute">{{ g.body }}</p>
          </li>
        </ul>
      </div>
    </section>

    <section class="mx-auto mt-24 max-w-[78rem] px-5 sm:px-8" aria-labelledby="soon">
      <h2 id="soon" class="font-display text-3xl font-extrabold sm:text-4xl">{{ t('discover.home.soon') }}</h2>
      <div class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <EventCard v-for="e in soon" :key="e.id" :event="e" />
      </div>
    </section>

    <section class="mx-auto mt-24 max-w-[78rem] px-5 sm:px-8">
      <div class="on-ink relative overflow-hidden rounded-[2.2rem] bg-night p-8 text-white sm:p-14">
        <div class="relative max-w-xl">
          <h2 class="font-display text-3xl font-extrabold sm:text-5xl">{{ t('discover.home.organizer.title') }}</h2>
          <p class="mt-4 text-mute-on-ink">{{ t('discover.home.organizer.body') }}</p>
          <UiAppButton :to="localePath('/organizer')" size="lg" class="mt-8">{{ t('discover.home.organizer.cta') }}</UiAppButton>
        </div>
        <BrandBoris :size="150" grounded track class="absolute -bottom-2 right-6 hidden sm:block lg:right-16 lg:h-[220px] lg:w-[220px]" />
      </div>
    </section>
  </div>
</template>
