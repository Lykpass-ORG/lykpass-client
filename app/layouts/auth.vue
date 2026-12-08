<script setup lang="ts">
import { CalendarCheck, Sparkles, Ticket } from 'lucide-vue-next'
// Sign in, sign up and organizer onboarding: one quiet column for the form, one night panel for the pitch.
const { t } = useI18n()
const localePath = useLocalePath()
const points = computed(() => [
  { icon: Ticket, title: t('auth.aside.tickets.title'), body: t('auth.aside.tickets.body') },
  { icon: Sparkles, title: t('auth.aside.boris.title'), body: t('auth.aside.boris.body') },
  { icon: CalendarCheck, title: t('auth.aside.door.title'), body: t('auth.aside.door.body') },
])
</script>

<template>
  <div class="grid min-h-dvh bg-paper text-ink lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ t('common.skipToContent') }}</a>
    <div class="flex min-h-dvh min-w-0 flex-col px-5 sm:px-8">
      <header class="flex h-[4.5rem] shrink-0 items-center justify-between gap-3">
        <NuxtLink :to="localePath('/')" :aria-label="t('common.home')" class="rounded-full"><BrandLogo /></NuxtLink>
        <div class="flex items-center gap-1.5"><LanguageSwitcher compact /><ThemeToggle class="!h-9 !w-9" /></div>
      </header>
      <main id="main" class="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-8 sm:py-12"><slot /></main>
      <footer class="flex h-14 shrink-0 items-center justify-center gap-5 text-[0.82rem] text-mute">
        <NuxtLink :to="localePath('/support')" class="hover:text-ink">{{ t('auth.footer.help') }}</NuxtLink>
        <NuxtLink :to="localePath('/privacy')" class="hover:text-ink">{{ t('auth.footer.privacy') }}</NuxtLink>
      </footer>
    </div>
    <aside class="on-ink relative m-3 hidden overflow-hidden rounded-[var(--radius-panel)] bg-night text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14" :aria-label="t('auth.aside.label')">
      <div>
        <p class="flex items-center gap-2.5 text-sm font-semibold text-mute-on-ink"><BrandBoris :size="28" :delay="0.4" /> {{ t('auth.aside.eyebrow') }}</p>
        <h2 class="mt-6 max-w-[14ch] font-display text-[clamp(2.4rem,3.6vw,3.6rem)] font-extrabold leading-[1.02]">{{ t('auth.aside.title') }}</h2>
      </div>
      <ul class="mt-12 space-y-6">
        <li v-for="p in points" :key="p.title" class="flex gap-4">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-brand-soft"><component :is="p.icon" class="h-5 w-5" aria-hidden /></span>
          <span><span class="block font-semibold">{{ p.title }}</span><span class="mt-0.5 block max-w-[34ch] text-[0.95rem] leading-relaxed text-mute-on-ink">{{ p.body }}</span></span>
        </li>
      </ul>
      <span class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand/25 blur-3xl" aria-hidden="true" />
    </aside>
    <OrgToaster />
  </div>
</template>
