<script setup lang="ts">
const props = withDefaults(defineProps<{ pct: number; size?: number; stroke?: number }>(), { size: 44, stroke: 5 })
const { t } = useI18n()
const r = computed(() => (props.size - props.stroke) / 2)
const c = computed(() => 2 * Math.PI * r.value)
</script>

<template>
  <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" class="-rotate-90" role="img" :aria-label="t('org.ring.sold', { pct })">
    <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" stroke="var(--line)" :stroke-width="stroke" />
    <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" stroke="var(--brand)" :stroke-width="stroke" stroke-linecap="round" :stroke-dasharray="c" :stroke-dashoffset="c * (1 - Math.min(100, pct) / 100)" class="transition-[stroke-dashoffset] duration-1000 ease-expo" />
  </svg>
</template>
