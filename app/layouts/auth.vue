<script setup lang="ts">
import { CalendarCheck, Sparkles, Ticket } from 'lucide-vue-next'
import type { ArtSlide } from '~/components/auth/ArtSlides.vue'
// Sign in, sign up and organizer onboarding: a photo panel on the left, one quiet column for the form on the right.
// The photo stays put at screen height; only the form column scrolls when a form is taller than the screen.
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const points = computed(() => [
  { icon: Ticket, title: t('auth.aside.tickets.title'), body: t('auth.aside.tickets.body') },
  { icon: Sparkles, title: t('auth.aside.boris.title'), body: t('auth.aside.boris.body') },
  { icon: CalendarCheck, title: t('auth.aside.door.title'), body: t('auth.aside.door.body') },
])

// Each page opens on its own photo so the flow never looks like one repeated screen.
const INTERVAL = 6500
const ART: Record<string, ArtSlide[]> = {
  login: [{ src: '/images/crowd-golden.jpg', position: '62% 50%' }, { src: '/images/live-singer.jpg', position: '46% 50%' }],
  signup: [{ src: '/images/organizer-orange.jpg', position: '58% 50%' }, { src: '/images/waxprint-dancers.jpg', position: '52% 50%' }],
  verify: [{ src: '/images/party-crowd.jpg', position: '46% 50%' }, { src: '/images/dance-floor.jpg', position: '60% 50%' }],
  onboarding: [{ src: '/images/portrait-orange-blazer.jpg', position: '72% 38%' }, { src: '/images/festival-stage.jpg', position: '74% 50%' }],
  forgot: [{ src: '/images/festival-stage.jpg', position: '74% 50%' }, { src: '/images/crowd-golden.jpg', position: '62% 50%' }],
}
const artKey = computed(() => Object.keys(ART).find(k => route.path.includes(`/${k}`)) ?? 'login')
const slides = computed(() => ART[artKey.value]!)
const slide = ref(0)
watch(artKey, () => { slide.value = 0 })
const point = computed(() => slide.value % points.value.length)
</script>

<template>
  <div class="grid min-h-dvh bg-paper text-ink lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)]">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ t('common.skipToContent') }}</a>
    <div class="flex min-h-dvh min-w-0 flex-col px-5 sm:px-8">
      <header class="flex h-16 shrink-0 items-center justify-between gap-3">
        <NuxtLink :to="localePath('/')" :aria-label="t('common.home')" class="rounded-full"><BrandLogo /></NuxtLink>
        <div class="flex items-center gap-1.5"><LanguageSwitcher compact /><ThemeToggle class="!h-9 !w-9" /></div>
      </header>
      <main id="main" class="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-6"><slot /></main>
      <footer class="flex h-12 shrink-0 items-center justify-center gap-5 text-[0.82rem] text-mute">
        <NuxtLink :to="localePath('/support')" class="hover:text-ink">{{ t('auth.footer.help') }}</NuxtLink>
        <NuxtLink :to="localePath('/privacy')" class="hover:text-ink">{{ t('auth.footer.privacy') }}</NuxtLink>
      </footer>
    </div>
    <aside class="on-ink isolate m-3 hidden overflow-hidden rounded-[var(--radius-panel)] bg-night text-white lg:sticky lg:top-3 lg:order-first lg:flex lg:h-[calc(100dvh-1.5rem)] lg:flex-col lg:justify-between lg:self-start lg:p-10 xl:p-12" :aria-label="t('auth.aside.label')">
      <Transition name="art-swap">
        <AuthArtSlides :key="artKey" v-model:index="slide" :slides="slides" :interval="INTERVAL" class="-z-20" />
      </Transition>
      <span class="art-scrim pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      <p class="flex items-center gap-2.5 text-sm font-semibold text-white/85"><BrandBoris :size="28" :delay="0.4" /> {{ t('auth.aside.eyebrow') }}</p>
      <div>
        <h2 class="max-w-[14ch] text-balance font-display text-[clamp(2rem,min(3.6vw,6.4vh),3.6rem)] font-extrabold leading-[1.02]">{{ t('auth.aside.title') }}</h2>
        <ul class="mt-6 grid xl:mt-8">
          <li v-for="(p, i) in points" :key="p.title" class="art-point col-start-1 row-start-1 flex gap-4" :class="{ on: i === point }" :aria-hidden="i !== point">
            <span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-brand-soft backdrop-blur-sm"><component :is="p.icon" class="h-5 w-5" aria-hidden /></span>
            <span><span class="block font-semibold">{{ p.title }}</span><span class="mt-0.5 block max-w-[34ch] text-[0.95rem] leading-relaxed text-white/80">{{ p.body }}</span></span>
          </li>
        </ul>
        <div v-if="slides.length > 1" class="mt-8 flex gap-1.5" aria-hidden="true">
          <span v-for="(s, i) in slides" :key="artKey + s.src" class="h-[3px] w-9 overflow-hidden rounded-full bg-white/25">
            <span v-if="i === slide" class="art-progress block h-full rounded-full bg-white" :style="{ animationDuration: `${INTERVAL}ms` }" />
          </span>
        </div>
      </div>
    </aside>
    <OrgToaster />
    <UiConfirmHost />
  </div>
</template>

<style scoped>
.art-scrim {
  background:
    linear-gradient(to top, color-mix(in srgb, #06100d 94%, transparent) 0%, color-mix(in srgb, #06100d 62%, transparent) 36%, transparent 68%),
    linear-gradient(to bottom, color-mix(in srgb, #06100d 66%, transparent) 0%, transparent 30%);
}
.art-swap-enter-active, .art-swap-leave-active { transition: opacity 0.9s ease-in-out; }
.art-swap-enter-from, .art-swap-leave-to { opacity: 0; }
.art-point { opacity: 0; transform: translateY(8px); transition: opacity 0.6s ease, transform 0.6s var(--ease-out-expo); }
.art-point.on { opacity: 1; transform: none; transition-delay: 0.35s; }
.art-progress { transform-origin: left; animation: art-progress linear both; }
@keyframes art-progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@media (prefers-reduced-motion: reduce) {
  .art-point { transform: none; transition: opacity 0.2s linear; }
  .art-progress { animation: none; }
}
</style>
