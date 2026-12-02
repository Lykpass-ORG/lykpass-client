<script setup lang="ts">
import { ExternalLink, Smartphone, X } from 'lucide-vue-next'
defineProps<{ title: string; hasFallback?: boolean }>()
defineEmits<{ close: [] }>()
</script>

<template>
  <div class="fixed inset-0 z-[70] grid place-items-end bg-night/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="jl-h" @click.self="$emit('close')" @keydown.esc="$emit('close')">
    <div class="w-full max-w-md rounded-t-[2rem] bg-surface p-6 shadow-lift sm:rounded-[2rem]">
      <div class="flex items-start justify-between gap-3">
        <h2 id="jl-h" class="font-display text-2xl font-bold">Join {{ title }}</h2>
        <button type="button" class="grid h-10 w-10 place-items-center rounded-full bg-tint hover:bg-tint-2" aria-label="Close" @click="$emit('close')"><X class="h-4 w-4" aria-hidden /></button>
      </div>
      <p class="mt-2 text-sm text-mute">Your ticket is valid for one active stream at a time. You don't need a Lykluk account to have bought it.</p>
      <div class="mt-5 space-y-3">
        <a href="#" class="flex items-center gap-3 rounded-2xl bg-brand p-4 font-semibold text-on-brand hover:bg-brand-deep" @click.prevent><Smartphone class="h-5 w-5" aria-hidden /> Open in the Lykluk app</a>
        <div class="rounded-2xl bg-tint p-4 text-sm">
          <p class="font-semibold">Don't have the app?</p>
          <div class="mt-2 flex flex-wrap gap-2">
            <a href="https://play.google.com/store/apps/details?id=com.lykluk.lykluk" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 rounded-full bg-night px-4 py-2 font-semibold text-white">Google Play <ExternalLink class="h-3.5 w-3.5" aria-hidden /></a>
            <a href="https://apps.apple.com/gb/app/lykluk/id6444111490" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 rounded-full bg-night px-4 py-2 font-semibold text-white">App Store <ExternalLink class="h-3.5 w-3.5" aria-hidden /></a>
          </div>
          <p class="mt-2 text-mute">After installing you're brought back to this event.</p>
        </div>
        <a href="#" class="flex items-center justify-center gap-2 rounded-2xl border border-line p-4 font-semibold hover:bg-tint" @click.prevent>Watch in browser</a>
        <p v-if="hasFallback" class="text-center text-xs text-mute">Lykluk unavailable? The organizer's backup stream link is shown here for ticket holders.</p>
      </div>
    </div>
  </div>
</template>
