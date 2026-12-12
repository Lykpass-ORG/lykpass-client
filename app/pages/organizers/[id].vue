<script setup lang="ts">
import { ArrowLeft, BadgeCheck, CalendarDays, ExternalLink, RefreshCw } from 'lucide-vue-next'
import { isOver } from '~/composables/useEventOps'
import type { ApiOrganizerPublic } from '~/utils/api'
import { ApiError } from '~/utils/api'

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const api = useApi()
const abs = useAbsoluteUrl()
const id = String(route.params.id)
const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

// Null: no such organizer. Any other failure is an error the page offers to retry.
const profile = useAsyncData(`organizer:${id}`, async (): Promise<ApiOrganizerPublic | null> => {
  if (!isId) return null
  try { return (await api.get<ApiOrganizerPublic>(`/organizers/${id}/public`)).data } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 422)) return null
    throw e
  }
})
const org = computed(() => profile.data.value ?? null)
const failed = computed(() => profile.status.value === 'error')

/* Their events: what is coming up, or what has been. The tab is in the address so it can be shared. */
const tab = computed<'upcoming' | 'past'>(() => (route.query.tab === 'past' ? 'past' : 'upcoming'))
const tabs = ['upcoming', 'past'] as const
const pick = (next: 'upcoming' | 'past') => router.replace({ query: next === 'past' ? { tab: 'past' } : {} })
const onTabKey = (e: KeyboardEvent) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  const next = tab.value === 'upcoming' ? 'past' : 'upcoming'
  void pick(next).then(() => document.getElementById(`org-tab-${next}`)?.focus())
}
// "Past" is everything that had started by the time the page was opened: one instant, shared by server and browser.
const asOf = useState(`organizer-as-of:${id}`, () => new Date().toISOString())
const feed = useEventFeed('organizer-events', () => (isId ? `/events?organizer_id=${id}&${tab.value === 'past' ? `starts_before=${encodeURIComponent(asOf.value)}` : 'upcoming=true'}` : null))
await Promise.all([profile, feed.ready])
// An event under way has started but not ended: it belongs to Upcoming, so Past leaves it out.
const list = computed(() => (tab.value === 'past' ? feed.items.value.filter((e) => isOver(e)) : feed.items.value))

if (import.meta.server && !org.value) setResponseStatus(useRequestEvent()!, failed.value ? 503 : 404)
const country = computed(() => (org.value ? new Intl.DisplayNames([locale.value], { type: 'region' }).of(org.value.country) ?? org.value.country : ''))
const website = computed(() => {
  try { const u = new URL(org.value?.website ?? ''); return ['http:', 'https:'].includes(u.protocol) ? { href: u.href, label: u.hostname.replace(/^www\./, '') } : null } catch { return null }
})
usePageSeo(() => {
  const o = org.value
  if (!o) return { title: t('organizerPage.notFound.seoTitle'), description: t('organizerPage.notFound.body') }
  return {
    title: t('organizerPage.seo.title', { name: o.name }),
    description: t('organizerPage.seo.description', { name: o.name }),
    image: o.logo_url ?? undefined,
    imageAlt: o.name,
    jsonLd: { '@context': 'https://schema.org', '@type': 'Organization', name: o.name, url: abs(localePath(`/organizers/${o.id}`)), logo: o.logo_url ?? undefined, sameAs: website.value ? [website.value.href] : undefined },
  }
})
</script>

<template>
  <div v-if="failed" class="mx-auto max-w-md px-5 pt-20 text-center" role="alert"><BrandBoris :size="72" class="mx-auto" /><h1 class="mt-4 font-display text-3xl font-semibold">{{ t('organizerPage.error.title') }}</h1><p class="mt-2 text-mute">{{ t('discover.events.error.body') }}</p><UiAppButton class="mt-6" @click="profile.refresh()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('common.retry') }}</UiAppButton></div>
  <div v-else-if="!org" class="mx-auto max-w-md px-5 pt-20 text-center"><BrandBoris :size="72" class="mx-auto" /><h1 class="mt-4 font-display text-3xl font-semibold">{{ t('organizerPage.notFound.title') }}</h1><p class="mt-2 text-mute">{{ t('organizerPage.notFound.body') }}</p><UiAppButton :to="localePath('/events')" class="mt-6">{{ t('event.notFound.cta') }}</UiAppButton></div>
  <div v-else class="mx-auto max-w-[78rem] px-5 pt-8 sm:px-8">
    <NuxtLink :to="localePath('/events')" class="inline-flex min-h-10 items-center gap-2 text-sm text-mute transition-colors duration-150 hover:text-ink"><ArrowLeft class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ t('event.allEvents') }}</NuxtLink>
    <header class="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
      <UiOrgMark :src="org.logo_url" :name="org.name" class="h-20 w-20 rounded-card font-display text-4xl sm:h-24 sm:w-24" />
      <div class="min-w-0">
        <p class="meta">{{ t('event.organizer.label') }}</p>
        <h1 class="mt-1 font-display text-4xl font-semibold leading-[0.95] [overflow-wrap:anywhere] min-[380px]:text-5xl sm:text-6xl">{{ org.name }}</h1>
        <ul class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mute">
          <li v-if="org.verified" class="inline-flex items-center gap-1.5 font-medium text-ok"><BadgeCheck class="h-4 w-4 shrink-0" aria-hidden /> {{ t('event.organizer.verified') }}</li>
          <li class="inline-flex items-center gap-2"><UiFlag :country="org.country" /> {{ country }}</li>
          <li class="inline-flex items-center gap-1.5"><CalendarDays class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('organizerPage.since', { date: fmtDate(org.since, { month: 'long', year: 'numeric' }, 'UTC') }) }}</li>
          <li>{{ t('event.organizer.events', org.events) }}</li>
          <li v-if="website" class="min-w-0 max-w-full"><a :href="website.href" target="_blank" rel="noopener nofollow" class="inline-flex max-w-full items-center gap-1.5 font-medium text-brand-ink underline-offset-4 hover:underline"><span class="truncate">{{ website.label }}</span><ExternalLink class="h-3.5 w-3.5 shrink-0" :stroke-width="1.5" aria-hidden /><span class="sr-only">{{ t('organizerPage.website') }}</span></a></li>
        </ul>
      </div>
    </header>

    <CouponNotice :organizer-id="org.id" class="mt-6" />

    <div class="mt-10 flex gap-7 border-b-2 border-ink" role="tablist" :aria-label="t('organizerPage.tabs.label')" @keydown="onTabKey">
      <button v-for="k in tabs" :id="`org-tab-${k}`" :key="k" type="button" role="tab" :aria-selected="tab === k" aria-controls="org-events" :tabindex="tab === k ? 0 : -1"
        class="-mb-0.5 min-h-11 border-b-[3px] pb-3 font-display text-2xl font-semibold transition-colors duration-150 sm:text-3xl" :class="tab === k ? 'border-brand text-ink' : 'border-transparent text-mute hover:text-ink'" @click="pick(k)">{{ t(`organizerPage.tabs.${k}`) }}</button>
    </div>
    <section id="org-events" role="tabpanel" :aria-labelledby="`org-tab-${tab}`" class="mt-6" tabindex="0">
      <div v-if="feed.pending.value" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true"><EventCardSkeleton v-for="n in 3" :key="n" /></div>
      <div v-else-if="feed.failed.value" class="rounded-panel bg-tint p-8 text-center sm:p-10" role="alert">
        <h2 class="font-display text-2xl font-semibold">{{ t('discover.events.error.title') }}</h2>
        <p class="mx-auto mt-2 max-w-md text-mute">{{ t('discover.events.error.body') }}</p>
        <UiAppButton variant="night" class="mt-6" @click="feed.retry()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('common.retry') }}</UiAppButton>
      </div>
      <template v-else>
        <div v-if="list.length" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"><EventCard v-for="e in list" :key="e.id" :event="e" /></div>
        <div v-else-if="!feed.hasMore.value" class="rounded-panel bg-tint p-8 text-center sm:p-10">
          <h2 class="font-display text-2xl font-semibold [overflow-wrap:anywhere]">{{ t(`organizerPage.empty.${tab}`, { name: org.name }) }}</h2>
          <div class="mt-6 flex flex-wrap justify-center gap-3 max-sm:[&>*]:w-full max-sm:[&>*]:whitespace-normal">
            <UiAppButton v-if="tab === 'upcoming' && org.events > 0" variant="outline" @click="pick('past')">{{ t('organizerPage.empty.seePast') }}</UiAppButton>
            <UiAppButton variant="night" :to="localePath('/events')">{{ t('event.notFound.cta') }}</UiAppButton>
          </div>
        </div>
        <div v-if="feed.hasMore.value || feed.moreFailed.value" class="mt-10 text-center">
          <p v-if="feed.moreFailed.value" class="mb-3 text-sm text-bad" role="alert">{{ t('discover.events.moreFailed') }}</p>
          <UiAppButton variant="outline" class="w-full sm:w-auto" :disabled="feed.loadingMore.value" @click="feed.loadMore()">{{ feed.loadingMore.value ? t('common.loading') : feed.moreFailed.value ? t('common.retry') : t('discover.events.loadMore') }}</UiAppButton>
        </div>
      </template>
    </section>

    <EventNewsSignup :organizer-id="org.id" :name="org.name" class="mt-14" />
  </div>
</template>
