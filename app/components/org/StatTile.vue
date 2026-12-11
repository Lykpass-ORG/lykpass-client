<script setup lang="ts">
import type { Component } from 'vue'
withDefaults(defineProps<{ icon: Component; label: string; value: string; footnote?: string; tone?: string; hero?: boolean; delay?: number; to?: string }>(), { tone: 'brand', delay: 0 })
</script>

<template>
  <component :is="to ? 'NuxtLink' : 'div'" :to="to" :data-tone="tone" class="dash-in block min-w-0 overflow-hidden rounded-card bg-surface text-ink ring-1 ring-sep [container-type:inline-size]" :class="[hero ? 'p-5 sm:p-6' : 'p-4 sm:p-5', to ? 'transition-colors duration-150 hover:bg-tint active:bg-tint' : '']" :style="{ '--d': `${delay}ms`, '--chars': value.length }">
    <div class="flex items-center gap-2 text-[0.82rem] text-mute"><component :is="icon" class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /><span class="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{{ label }}</span></div>
    <p class="tabular mt-3 font-display font-semibold leading-none" :style="{ fontSize: hero ? 'min(4rem, calc(100cqw / var(--chars) * 2))' : 'min(2.75rem, calc(100cqw / var(--chars) * 2))' }">{{ value }}</p>
    <p v-if="footnote" class="mt-1.5 text-[0.82rem] text-mute [overflow-wrap:anywhere]">{{ footnote }}</p>
    <slot />
  </component>
</template>
