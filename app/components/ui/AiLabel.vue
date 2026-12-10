<script setup lang="ts">
defineProps<{ text?: string }>()
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-tag bg-tint px-2.5 py-1 text-xs font-semibold text-brand-ink">
    <BrandBoris :size="14" />
    {{ text ?? $t('site.aiLabel') }}
  </span>
</template>
