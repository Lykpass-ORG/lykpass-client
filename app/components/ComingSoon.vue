<script setup lang="ts">
defineProps<{ title: string; blurb: string; tier: string }>()
const localePath = useLocalePath()
</script>

<template>
  <div class="mx-auto max-w-2xl px-5 pt-20 text-center sm:px-8">
    <BrandBoris :size="96" class="mx-auto" grounded />
    <p class="mt-6 text-sm font-semibold uppercase tracking-wider text-brand-ink">{{ tier }}</p>
    <h1 class="mt-2 font-display text-4xl font-extrabold">{{ title }}</h1>
    <p class="mt-3 text-mute">{{ blurb }}</p>
    <UiAppButton :to="localePath('/events')" class="mt-8">{{ $t('site.comingSoon.back') }}</UiAppButton>
  </div>
</template>
