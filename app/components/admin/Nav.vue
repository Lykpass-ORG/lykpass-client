<script setup lang="ts">
/** The LykPass team's pages, at the top of each of them. */
const { t } = useI18n()
const localePath = useLocalePath()
const pages = [{ path: '/admin/activity', label: 'adminNav.activity' }, { path: '/admin/payouts', label: 'adminNav.payouts' }]
</script>

<template>
  <nav :aria-label="t('adminNav.label')" class="flex flex-wrap gap-x-6 border-b border-sep">
    <NuxtLink
      v-for="p in pages" :key="p.path" :to="localePath(p.path)"
      class="-mb-px inline-flex min-h-11 items-center border-b-2 border-transparent font-semibold text-mute hover:text-ink"
      active-class="!border-brand !text-ink"
    >{{ t(p.label) }}</NuxtLink>
  </nav>
</template>
