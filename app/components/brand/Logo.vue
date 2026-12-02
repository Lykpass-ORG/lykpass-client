<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'ink' | 'paper' }>(), { tone: 'ink' })
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <svg viewBox="0 0 32 32" class="h-7 w-7" aria-hidden="true">
      <path d="M6 5h20a3 3 0 0 1 3 3v4.2a3.8 3.8 0 0 0 0 7.6V24a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4.2a3.8 3.8 0 0 0 0-7.6V8a3 3 0 0 1 3-3Z" fill="#ff5709" />
      <path d="M21 9v14" stroke="#fff" stroke-opacity=".45" stroke-width="1.4" stroke-dasharray="2 2" />
      <path d="m13.2 10.4 1.25 3.35 3.35 1.25-3.35 1.25-1.25 3.35-1.25-3.35L8.6 15l3.35-1.25 1.25-3.35Z" fill="#0e2622" />
    </svg>
    <span class="font-display text-[1.4rem] font-extrabold tracking-[-0.04em]" :class="tone === 'paper' ? 'text-white' : 'text-ink'">lykpass</span>
  </span>
</template>
