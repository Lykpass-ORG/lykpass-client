<script setup lang="ts">
/** `slim`: below wide screens only the legal line, on pages that have their own way around (layouts/me.vue). */
defineProps<{ slim?: boolean }>()
const { t } = useI18n()
const localePath = useLocalePath()
const cols = computed(() => [
  { id: 'attendees', title: t('site.footer.attendees'), links: [['discover', '/events'], ['saved', '/saved'], ['tickets', '/tickets'], ['account', '/account'], ['help', '/support'], ['privacy', '/privacy']] },
  { id: 'organizers', title: t('site.footer.organizers'), links: [['create', '/organizer'], ['pricing', '/organizer'], ['online', '/organizer'], ['payoutTerms', '/legal/payout-terms']] },
].map((c) => ({ ...c, links: c.links.map(([id, to]) => ({ id: id!, label: t(`site.footer.links.${id}`), to: localePath(to!) })) })))
const legal = computed(() => [['terms', '/legal/terms'], ['privacyPolicy', '/legal/privacy-policy'], ['legalHub', '/legal']].map(([id, to]) => ({ id: id!, label: t(`site.footer.links.${id}`), to: localePath(to!) })))
</script>

<template>
  <footer class="mt-24 border-t-2 border-ink bg-paper" :class="slim ? 'max-lg:mt-0 max-lg:border-t-0' : ''">
    <div class="mx-auto grid max-w-[78rem] grid-cols-2 gap-x-6 gap-y-10 px-5 py-12 sm:gap-x-10 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr]" :class="slim ? 'max-lg:hidden' : ''">
      <div class="col-span-2 md:col-span-1">
        <BrandLogo />
        <p class="mt-4 max-w-[24rem] text-[0.95rem] leading-relaxed text-mute">{{ t('site.footer.tagline') }}</p>
      </div>
      <nav v-for="c in cols" :key="c.id" class="min-w-0" :aria-label="c.title">
        <h2 class="font-sans text-sm font-medium text-ink">{{ c.title }}</h2>
        <ul class="mt-3 sm:space-y-2 max-sm:mt-1.5">
          <li v-for="l in c.links" :key="l.id"><NuxtLink :to="l.to" class="text-[0.95rem] text-mute [overflow-wrap:anywhere] transition-colors duration-150 hover:text-ink max-sm:inline-block max-sm:py-2">{{ l.label }}</NuxtLink></li>
        </ul>
      </nav>
    </div>
    <div class="mx-auto flex max-w-[78rem] flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-line px-5 py-5 sm:px-8" :class="slim ? 'max-lg:py-2.5' : ''">
      <p class="meta">© 2026 Lykpass</p>
      <nav :aria-label="t('site.footer.legal')">
        <ul class="flex flex-wrap gap-x-4 gap-y-1 max-sm:gap-y-0">
          <li v-for="l in legal" :key="l.id"><NuxtLink :to="l.to" class="text-[0.82rem] text-mute transition-colors duration-150 hover:text-ink max-sm:inline-block max-sm:py-2.5">{{ l.label }}</NuxtLink></li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
