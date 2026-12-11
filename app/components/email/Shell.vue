<script setup lang="ts">
/** The quiet card the email links open: whose emails this is about, one thing to do, nothing else to look at. */
defineProps<{ name?: string; logo?: string | null }>()
</script>

<template>
  <div class="mx-auto flex min-h-[62dvh] max-w-lg flex-col justify-center px-5 py-12 sm:px-8">
    <div class="rounded-panel bg-surface p-6 shadow-soft ring-1 ring-line sm:p-9">
      <p v-if="name" class="mb-6 flex min-w-0 items-center gap-3 border-b border-line pb-5"><UiOrgMark :src="logo" :name="name" class="h-11 w-11 rounded-ctl font-display text-xl" /><span class="min-w-0 font-display text-xl font-semibold [overflow-wrap:anywhere]">{{ name }}</span></p>
      <slot />
    </div>
  </div>
</template>
