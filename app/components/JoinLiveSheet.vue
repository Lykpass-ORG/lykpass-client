<script setup lang="ts">
import { ExternalLink, Smartphone, X } from 'lucide-vue-next'
defineProps<{ title: string; hasFallback?: boolean }>()
defineEmits<{ close: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="fixed inset-0 z-[70] grid place-items-end bg-night/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="jl-h" @click.self="$emit('close')" @keydown.esc="$emit('close')">
    <div class="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:rounded-panel sm:p-6">
      <div class="flex items-start justify-between gap-3">
        <h2 id="jl-h" class="min-w-0 font-display text-2xl font-semibold [overflow-wrap:anywhere]">{{ t('event.joinLive.title', { title }) }}</h2>
        <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2" :aria-label="t('common.close')" @click="$emit('close')"><X class="h-4 w-4" aria-hidden /></button>
      </div>
      <p class="mt-2 text-sm text-mute">{{ t('event.joinLive.intro') }}</p>
      <div class="mt-5 space-y-3">
        <a href="#" class="flex items-center gap-3 rounded-card bg-brand p-4 font-semibold text-on-brand hover:bg-brand-deep" @click.prevent><Smartphone class="h-5 w-5" aria-hidden /> {{ t('event.joinLive.openApp') }}</a>
        <div class="rounded-card bg-tint p-4 text-sm">
          <p class="font-semibold">{{ t('event.joinLive.noApp') }}</p>
          <div class="mt-2 flex flex-wrap gap-2">
            <a href="https://play.google.com/store/apps/details?id=com.lykluk.lykluk" target="_blank" rel="noopener" class="inline-flex min-h-10 items-center gap-1.5 rounded-ctl bg-night px-4 py-2 font-semibold text-white max-sm:flex-1 max-sm:justify-center">Google Play <ExternalLink class="h-3.5 w-3.5" aria-hidden /></a>
            <a href="https://apps.apple.com/gb/app/lykluk/id6444111490" target="_blank" rel="noopener" class="inline-flex min-h-10 items-center gap-1.5 rounded-ctl bg-night px-4 py-2 font-semibold text-white max-sm:flex-1 max-sm:justify-center">App Store <ExternalLink class="h-3.5 w-3.5" aria-hidden /></a>
          </div>
          <p class="mt-2 text-mute">{{ t('event.joinLive.afterInstall') }}</p>
        </div>
        <a href="#" class="flex items-center justify-center gap-2 rounded-card border border-line p-4 font-semibold hover:bg-tint" @click.prevent>{{ t('event.joinLive.browser') }}</a>
        <p v-if="hasFallback" class="text-center text-xs text-mute">{{ t('event.joinLive.fallback') }}</p>
      </div>
    </div>
  </div>
</template>
