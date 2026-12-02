<script setup lang="ts">
import type { Component } from 'vue'
withDefaults(defineProps<{ icon: Component; label: string; value: string; footnote?: string; tone?: string; hero?: boolean; delay?: number; to?: string }>(), { tone: 'brand', delay: 0 })
</script>

<template>
  <component :is="to ? 'NuxtLink' : 'div'" :to="to" :data-tone="tone" class="dash-in block min-w-0 overflow-hidden rounded-[20px] bg-grp text-ink [container-type:inline-size]" :class="[hero ? 'p-5 sm:p-6' : 'p-4 sm:p-5', to ? 'transition-transform duration-300 ease-expo hover:-translate-y-0.5' : '']" :style="{ '--d': `${delay}ms`, '--chars': value.length }">
    <div class="flex items-center gap-2 text-[0.82rem] font-semibold" style="color: var(--tone)"><component :is="icon" class="h-[1.05rem] w-[1.05rem] shrink-0" :stroke-width="2.1" aria-hidden /><span>{{ label }}</span></div>
    <p class="tabular mt-2.5 font-display font-bold leading-[1.02] tracking-tight" :style="{ fontSize: hero ? 'min(3.25rem, calc(100cqw / var(--chars) * 1.5))' : 'min(2.1rem, calc(100cqw / var(--chars) * 1.45))' }">{{ value }}</p>
    <p v-if="footnote" class="mt-1.5 text-[0.82rem] text-mute">{{ footnote }}</p>
    <slot />
  </component>
</template>
