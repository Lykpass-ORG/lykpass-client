<script setup lang="ts">
import { LOGO_LYK, LOGO_ORANGE, LOGO_PASS, LOGO_TICKET, LOGO_VIEWBOX } from '~/utils/logo-paths'

// The Lykpass wordmark: "LYK" and the ticket outline take the current text colour
// (ink on light surfaces, white on dark), "PASS" stays brand orange.
withDefaults(defineProps<{ tone?: 'ink' | 'paper' }>(), { tone: 'ink' })
</script>

<template>
  <span class="inline-flex items-center">
    <svg :viewBox="LOGO_VIEWBOX" role="img" aria-label="Lykpass" class="h-8 w-auto" :class="tone === 'paper' ? 'text-white' : 'text-ink'">
      <path v-for="d in LOGO_LYK" :key="d.slice(0, 16)" :d="d" fill="currentColor" />
      <path v-for="d in LOGO_PASS" :key="d.slice(0, 16)" :d="d" :fill="LOGO_ORANGE" />
      <path :d="LOGO_TICKET" fill="currentColor" />
    </svg>
  </span>
</template>
