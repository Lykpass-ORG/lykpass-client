<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const cols = computed(() => [
  { id: 'attendees', title: t('site.footer.attendees'), links: [['discover', '/events'], ['saved', '/saved'], ['tickets', '/tickets'], ['account', '/account'], ['help', '/support'], ['privacy', '/privacy']] },
  { id: 'organizers', title: t('site.footer.organizers'), links: [['create', '/organizer'], ['pricing', '/organizer'], ['online', '/organizer']] },
].map((c) => ({ ...c, links: c.links.map(([id, to]) => ({ id: id!, label: t(`site.footer.links.${id}`), to: localePath(to!) })) })))
</script>

<template>
  <footer class="mt-24 bg-paper">
    <div class="mx-auto grid max-w-[78rem] grid-cols-2 gap-10 px-5 py-14 sm:px-8 sm:py-16 md:grid-cols-[1.5fr_1fr_1fr]">
      <div class="col-span-2 md:col-span-1">
        <BrandLogo />
        <p class="mt-4 max-w-[22rem] text-[0.95rem] leading-relaxed text-mute">{{ t('site.footer.tagline') }}</p>
      </div>
      <nav v-for="c in cols" :key="c.id" :aria-label="c.title">
        <h2 class="font-sans text-[0.85rem] font-semibold tracking-normal text-ink">{{ c.title }}</h2>
        <ul class="mt-4 space-y-2.5">
          <li v-for="l in c.links" :key="l.id"><NuxtLink :to="l.to" class="text-[0.95rem] text-mute transition-colors hover:text-brand-ink">{{ l.label }}</NuxtLink></li>
        </ul>
      </nav>
    </div>
    <div class="mx-auto flex max-w-[78rem] flex-col gap-2 border-t border-line px-5 py-6 text-[0.82rem] text-mute sm:flex-row sm:justify-between sm:px-8">
      <p>© 2026 Lykpass.</p>
      <p>{{ t('site.footer.prototype') }}</p>
    </div>
  </footer>
</template>
