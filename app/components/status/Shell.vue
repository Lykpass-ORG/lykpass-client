<script setup lang="ts">
/**
 * The frame of the full-screen status pages (not found, offline, broken): no site header, sidebar or
 * footer, only the wordmark home, the page's own content and a way to reach support. Printer's crop
 * marks sit in the corners: these pages are a sheet of the same ticket stock as the rest of Lykpass.
 * `overlay` is for a screen laid over a page (offline): no links out, since there is nowhere to go yet.
 */
const props = defineProps<{ lang: string; label?: string; overlay?: boolean; home?: (path: string) => void }>()
const { t, locale } = useI18n()
const tx = (k: string) => t(k, {}, { locale: props.lang as typeof locale.value })
// Inside the error page a plain link would keep the error on screen: leave through clearError.
const go = (e: MouseEvent, path: string) => {
  if (!props.home || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
  e.preventDefault()
  props.home(path)
}
</script>

<template>
  <div class="relative isolate flex min-h-dvh flex-col overflow-hidden bg-paper text-ink">
    <span v-for="c in ['tl', 'tr', 'bl', 'br']" :key="c" class="status-crop" :class="`status-crop-${c}`" aria-hidden="true" />
    <div class="relative z-10 flex items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-8">
      <span v-if="overlay"><BrandLogo /></span>
      <a v-else :href="`/${lang}`" class="rounded-tag" :aria-label="tx('common.home')" @click="go($event, `/${lang}`)"><BrandLogo /></a>
      <span v-if="label" class="meta truncate">{{ label }}</span>
    </div>
    <component :is="overlay ? 'div' : 'main'" :id="overlay ? undefined : 'main'" class="relative z-10 flex flex-1 items-center py-10 sm:py-14"><slot /></component>
    <div class="relative z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 pb-6 sm:px-10 sm:pb-8">
      <span class="meta">lykpass.com</span>
      <a v-if="!overlay" :href="`/${lang}/support`" class="text-sm text-mute underline-offset-4 transition-colors hover:text-ink hover:underline" @click="go($event, `/${lang}/support`)">{{ tx('status.help') }}</a>
    </div>
  </div>
</template>
