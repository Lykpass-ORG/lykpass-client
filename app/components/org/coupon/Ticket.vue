<script setup lang="ts">
/** A coupon as the thing it is: a stub with what it gives and its code, torn along the perforation. */
defineProps<{ code: string; deal: string; terms: string[] }>()
</script>

<template>
  <div class="relative rounded-card bg-ink text-paper">
    <div class="px-5 pb-5 pt-5">
      <p class="font-display text-4xl font-semibold leading-none [overflow-wrap:anywhere]">{{ deal }}</p>
      <ul v-if="terms.length" class="mt-3 space-y-0.5 text-sm opacity-80"><li v-for="line in terms" :key="line" class="[overflow-wrap:anywhere]">{{ line }}</li></ul>
    </div>
    <div class="border-t-[1.5px] border-dashed border-paper/30" aria-hidden="true" />
    <p class="px-5 py-4 font-mono text-xl font-semibold tracking-[0.12em] [overflow-wrap:anywhere]">{{ code || '······' }}</p>
  </div>
</template>
