<script setup lang="ts">
defineProps<{ text?: string }>()
</script>

<template>
  <span class="inline-flex items-center gap-1.5 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-brand-ink">
    <BrandBoron :size="14" />
    {{ text ?? 'AI-assisted' }}
  </span>
</template>
