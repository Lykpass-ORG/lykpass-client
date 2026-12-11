<script setup lang="ts">
// <html lang>, canonical, hreflang alternates (with x-default) and og:locale for the active language.
// Pages add their own title, description and social cards with usePageSeo().
const head = useLocaleHead({ dir: true, lang: true, seo: true })
const { t } = useI18n()
const indexable = useRuntimeConfig().public.indexable
useHead(() => ({
  htmlAttrs: { lang: head.value.htmlAttrs?.lang, dir: head.value.htmlAttrs?.dir },
  link: [...(head.value.link ?? [])],
  meta: [
    ...(head.value.meta ?? []),
    { key: 'robots', name: 'robots', content: indexable ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow' },
  ],
}))
useSeoMeta({ title: () => t('meta.title'), description: () => t('meta.description') })
</script>

<template>
  <NuxtLayout><NuxtPage /></NuxtLayout>
  <ClientOnly><OfflineGate /></ClientOnly>
</template>
