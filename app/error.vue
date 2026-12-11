<script setup lang="ts">
import type { NuxtError } from '#app'

/**
 * What is shown for an address that is not a page (404), or when a page could not be rendered at all.
 * It speaks the language in the address ("/de/…") when there is one, else the visitor's.
 */
const props = defineProps<{ error: NuxtError }>()
const { t, locale, locales, loadLocaleMessages } = useI18n()
type Code = typeof locale.value
const inPath = useRequestURL().pathname.split('/')[1] ?? ''
const lang = (locales.value.find((l) => l.code === inPath)?.code ?? locale.value) as Code
// Another language than the one loaded: fetch its texts before rendering.
if (lang !== locale.value) { try { await loadLocaleMessages(lang) } catch { /* the fallback language is shown */ } }
const tx = (key: string) => t(key, {}, { locale: lang })
const missing = computed(() => props.error?.statusCode === 404)
const title = computed(() => tx(missing.value ? 'site.error.notFoundTitle' : 'site.error.title'))
useHead(() => ({ title: `${title.value} · Lykpass`, htmlAttrs: { lang }, meta: [{ name: 'robots', content: 'noindex' }] }))
const home = () => clearError({ redirect: `/${lang}` })
const retry = () => { if (import.meta.client) window.location.reload() }
</script>

<template>
  <div class="grid min-h-screen place-items-center bg-paper px-5 py-16 text-ink">
    <main class="w-full max-w-md text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h1 class="mt-4 font-display text-3xl font-semibold [overflow-wrap:anywhere]">{{ title }}</h1>
      <p class="mt-2 text-mute">{{ tx(missing ? 'site.error.notFoundBody' : 'site.error.body') }}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <UiAppButton v-if="!missing" variant="outline" @click="retry">{{ tx('site.error.retry') }}</UiAppButton>
        <UiAppButton @click="home">{{ tx('site.error.home') }}</UiAppButton>
      </div>
    </main>
  </div>
</template>
