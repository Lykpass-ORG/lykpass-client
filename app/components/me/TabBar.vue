<script setup lang="ts">
/** Phones and tablets: the buyer's four places, always in reach of a thumb. */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const here = computed(() => meLinkAt(stripLocale(route.path)))
</script>

<template>
  <nav class="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" :aria-label="t('me.nav.label')">
    <ul class="mx-auto grid max-w-lg grid-cols-4">
      <li v-for="l in ME_LINKS" :key="l.id" class="min-w-0">
        <NuxtLink :to="localePath(l.to)" class="flex h-16 flex-col items-center justify-center gap-1 px-0.5 transition-colors duration-150 active:bg-tint" :class="here === l.id ? 'text-ink' : 'text-mute'" :aria-current="here === l.id ? 'page' : undefined">
          <span class="grid h-7 w-12 place-items-center rounded-full transition-colors duration-200" :class="here === l.id ? 'bg-brand text-on-brand' : ''"><component :is="l.icon" class="h-5 w-5" :stroke-width="here === l.id ? 2 : 1.5" aria-hidden /></span>
          <span class="max-w-full truncate text-[0.7rem] leading-tight" :class="here === l.id ? 'font-semibold' : 'font-medium'">{{ t(`me.nav.${l.id}`) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
