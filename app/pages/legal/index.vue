<script setup lang="ts">
import { ArrowRight, CalendarClock, FileText, Landmark, Scale, ShieldCheck } from 'lucide-vue-next'
import { plainTitle } from '~/utils/legal'

// Every legal document in one place: what each covers, the version in force, and any change announced.
const { t } = useI18n()
const localePath = useLocalePath()
const abs = useAbsoluteUrl()
const { data: docs, error, refresh } = await useLegalDocuments()
if (import.meta.server && error.value) { const event = useRequestEvent(); if (event) setResponseStatus(event, 503) }
const icons: Record<string, typeof FileText> = { terms: Scale, 'privacy-policy': ShieldCheck, 'payout-terms': Landmark }
const long = (iso: string) => fmtDate(iso, { day: 'numeric', month: 'long', year: 'numeric' }, 'UTC')

usePageSeo(() => {
  const url = abs(localePath('/legal'))
  return {
    title: `${t('legal.hub.title')} · Lykpass`,
    description: t('legal.hub.description'),
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: t('legal.hub.title'),
        description: t('legal.hub.description'),
        isPartOf: { '@type': 'WebSite', name: 'Lykpass', url: abs(localePath('/')) },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: (docs.value ?? []).map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: plainTitle(d.title), url: abs(localePath(`/legal/${d.key}`)) })),
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Lykpass', item: abs(localePath('/')) },
          { '@type': 'ListItem', position: 2, name: t('legal.hub.title'), item: url },
        ],
      },
    ],
  }
})
</script>

<template>
  <div class="mx-auto max-w-4xl px-5 pt-10 sm:px-8">
    <header class="border-b-2 border-ink pb-6">
      <p class="meta">Lykpass</p>
      <h1 class="mt-2 font-display text-4xl font-semibold sm:text-5xl lg:text-6xl">{{ t('legal.hub.title') }}</h1>
      <p class="mt-4 max-w-2xl text-lg leading-relaxed text-mute">{{ t('legal.hub.intro') }}</p>
    </header>

    <LegalMissing v-if="error && !docs" failed @retry="refresh()" />
    <ul v-else class="mt-10 grid gap-4">
      <li v-for="d in docs" :key="d.key">
        <NuxtLink :to="localePath(`/legal/${d.key}`)" class="group flex gap-4 rounded-panel bg-surface p-5 ring-1 ring-line transition-[box-shadow,background-color] duration-150 hover:shadow-[var(--sh-lift)] sm:gap-5 sm:p-6">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-card bg-tint text-ink" aria-hidden>
            <component :is="icons[d.key] ?? FileText" class="h-5 w-5" :stroke-width="1.5" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-start justify-between gap-3">
              <span class="font-display text-2xl font-semibold leading-tight hyphens-auto [overflow-wrap:anywhere]">{{ d.title }}</span>
              <ArrowRight class="mt-1.5 h-5 w-5 shrink-0 text-mute transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink" :stroke-width="1.5" aria-hidden />
            </span>
            <span class="mt-1.5 block leading-relaxed text-mute">{{ d.summary }}</span>
            <span class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span v-if="d.current" class="meta">{{ t('legal.doc.version', { version: d.current.version }) }}</span>
              <span v-if="d.current" class="text-mute">{{ t('legal.doc.inForce', { date: long(d.current.effective_at) }) }}</span>
              <span v-if="d.versions > 1" class="text-mute">{{ t('legal.hub.versions', { n: d.versions }, d.versions) }}</span>
              <span v-if="d.upcoming" class="inline-flex items-center gap-1.5 rounded-tag bg-info-tint px-2 py-1 text-xs font-medium text-info">
                <CalendarClock class="h-3.5 w-3.5" :stroke-width="2" aria-hidden />{{ t('legal.hub.upcoming', { date: long(d.upcoming.effective_at) }) }}
              </span>
            </span>
          </span>
        </NuxtLink>
      </li>
    </ul>

    <section class="mt-12 flex flex-col gap-4 rounded-panel bg-night p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div class="min-w-0">
        <h2 class="font-display text-2xl font-semibold">{{ t('legal.help.title') }}</h2>
        <p class="mt-1 text-mute-on-ink">{{ t('legal.help.body') }}</p>
      </div>
      <UiAppButton :to="localePath('/support')" class="w-full shrink-0 sm:w-auto">{{ t('legal.help.cta') }}</UiAppButton>
    </section>
  </div>
</template>
