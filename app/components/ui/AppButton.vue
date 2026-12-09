<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
const props = withDefaults(defineProps<{ to?: RouteLocationRaw; variant?: 'brand' | 'night' | 'soft' | 'ghost' | 'outline'; size?: 'md' | 'lg'; block?: boolean; type?: 'button' | 'submit'; disabled?: boolean }>(), {
  variant: 'brand', size: 'md', type: 'button',
})
// A button never grows past its parent. A full-width one wraps a long label onto a second line
// (German and French labels are often half as long again as the English); an inline one stays on one line.
const cls = computed(() => [
  'inline-flex min-w-0 max-w-full items-center justify-center gap-2 rounded-ctl text-center font-medium leading-tight transition-[background-color,color,border-color,transform] duration-150 ease-expo active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
  props.size === 'lg' ? 'min-h-12 px-5 py-3 text-base' : 'min-h-11 px-4 py-2.5 text-[0.95rem]',
  props.block ? 'w-full text-balance [overflow-wrap:anywhere]' : 'whitespace-nowrap',
  {
    brand: 'bg-brand text-on-brand hover:bg-brand-deep',
    night: 'bg-night text-white hover:bg-night-2',
    soft: 'bg-tint text-ink hover:bg-tint-2',
    ghost: 'text-ink hover:bg-tint',
    outline: 'border border-ink/25 text-ink hover:border-ink hover:bg-tint',
  }[props.variant],
])
</script>

<template>
  <NuxtLink v-if="to && !disabled" :to="to" :class="cls"><slot /></NuxtLink>
  <button v-else :type="type" :disabled="disabled" :class="cls"><slot /></button>
</template>
