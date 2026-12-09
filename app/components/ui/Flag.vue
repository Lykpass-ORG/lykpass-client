<script setup lang="ts">
// A language's flag, from flagcdn.com. The country comes from the locale's tag (en-GB -> gb), so a
// new language needs nothing here. Pass `country` (an ISO code such as NG) to show a country's flag instead.
// Always decorative: the language's or country's name sits beside it.
const props = defineProps<{ language?: string; country?: string; plain?: boolean }>()
const country = computed(() => (props.country || props.language?.split('-')[1])?.toLowerCase())
</script>

<template>
  <img v-if="country" :src="`https://flagcdn.com/${country}.svg`" alt="" width="20" height="15" loading="lazy" decoding="async"
    class="h-[15px] w-5 shrink-0 rounded-[2px] object-cover" :class="plain ? '[[data-theme=dark]_&]:ring-1 [[data-theme=dark]_&]:ring-white/30' : 'ring-1 ring-ink/15'">
</template>
