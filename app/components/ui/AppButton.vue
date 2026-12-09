<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
const props = withDefaults(defineProps<{ to?: RouteLocationRaw; variant?: 'brand' | 'night' | 'soft' | 'ghost' | 'outline'; size?: 'md' | 'lg'; block?: boolean; type?: 'button' | 'submit'; disabled?: boolean }>(), {
  variant: 'brand', size: 'md', type: 'button',
})
const cls = computed(() => [
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-300 disabled:pointer-events-none disabled:opacity-45',
  props.size === 'lg' ? 'px-7 py-4 text-base' : 'px-5 py-3 text-[0.95rem]',
  props.block ? 'w-full' : '',
  {
    brand: 'bg-brand text-on-brand hover:bg-brand-deep',
    night: 'bg-night text-white hover:bg-night-2',
    soft: 'bg-tint text-ink hover:bg-tint-2',
    ghost: 'text-ink hover:bg-tint',
    outline: 'border border-line text-ink hover:bg-tint',
  }[props.variant],
])
</script>

<template>
  <NuxtLink v-if="to && !disabled" :to="to" :class="cls"><slot /></NuxtLink>
  <button v-else :type="type" :disabled="disabled" :class="cls"><slot /></button>
</template>
