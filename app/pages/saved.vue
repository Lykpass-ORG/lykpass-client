<script setup lang="ts">
import { Heart, RefreshCw } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
import { isOver, isPublic } from '~/composables/useEventOps'
import type { LykEvent } from '~/types'

definePageMeta({ layout: 'me' })
const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
useHead(() => ({ title: t('discover.saved.pageTitle') }))
const auth = useAuth()
const ev = useEvents()
const saved = useSavedEvents()
const device = useSaved()

// The session lives in the browser. Until it has been read there (and anything saved on this device has
// moved into the account), the page shows its loading state.
const ready = ref(false)
const signedIn = computed(() => ready.value && auth.signedIn.value)

/* Signed in: the account's list, latest saved first, a page at a time. */
const feed = useEventFeed('saved', () => (signedIn.value ? '/events/saved' : null), { auth: true, clientOnly: true })

/* Signed out: what was saved on this device, each read by its link when the catalogue doesn't hold it. */
const local = ref<LykEvent[]>([])
const gone = ref<string[]>([])
const localState = ref<'loading' | 'ready' | 'error'>('loading')
const readDevice = async (fresh = false) => {
  localState.value = 'loading'
  try {
    const found = await Promise.all(device.value.map(async (slug) => {
      const have = fresh ? undefined : getEvent(slug)
      if (have) return { slug, event: isPublic(have) ? have : null }
      const a = await ev.fetchEvent(slug)
      return { slug, event: a ? ev.keep(a, getEvent(slug)) : null }
    }))
    local.value = found.flatMap((f) => (f.event ? [f.event] : []))
    gone.value = found.filter((f) => !f.event).map((f) => f.slug)
    localState.value = 'ready'
  } catch { localState.value = 'error' }
}
const prune = () => { device.value = device.value.filter((s) => !gone.value.includes(s)); gone.value = [] }

onMounted(async () => {
  await auth.restore()
  await saved.sync()
  ready.value = true
})
watch(() => ready.value && !auth.signedIn.value, (yes) => { if (yes) void readDevice() })
// The events' texts come in the page's language: read them again when it changes (the signed-in list does so itself).
watch(locale, () => { if (ready.value && !auth.signedIn.value) void readDevice(true) })

const list = computed(() => (signedIn.value ? feed.items.value : local.value))
const pending = computed(() => !ready.value || (signedIn.value ? feed.pending.value : localState.value === 'loading'))
const failed = computed(() => !pending.value && (signedIn.value ? feed.failed.value : localState.value === 'error'))
const retry = () => (signedIn.value ? feed.retry() : readDevice())
const upcoming = computed(() => list.value.filter((e) => !isOver(e)))
const past = computed(() => list.value.filter((e) => isOver(e)))
const signInPath = computed(() => localePath({ path: '/auth/login', query: { as: 'attendee', next: route.fullPath } }))
</script>

<template>
  <div class="px-4 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-8 lg:pt-10">
    <h1 class="font-display text-4xl font-semibold leading-none [overflow-wrap:anywhere] sm:text-5xl">{{ t('discover.saved.title') }}</h1>
    <p class="mt-1.5 text-mute sm:mt-2 sm:text-lg">{{ t('discover.saved.intro') }}</p>
    <div v-if="ready && !signedIn" class="mt-6 flex flex-col items-start justify-between gap-4 rounded-card bg-tint p-5 sm:flex-row sm:items-center">
      <p class="min-w-0"><span class="block font-medium">{{ t('discover.saved.offer.title') }}</span><span class="text-sm text-mute">{{ t('discover.saved.offer.body') }}</span></p>
      <UiAppButton :to="signInPath" variant="outline" class="w-full shrink-0 sm:w-auto">{{ t('discover.saved.offer.cta') }}</UiAppButton>
    </div>
    <p v-if="!signedIn && gone.length" class="mt-4 flex flex-wrap items-center gap-3 rounded-card bg-warn-tint p-3.5 text-sm text-warn" role="status">{{ t('discover.saved.gone', gone.length) }} <button type="button" class="-my-2 inline-flex min-h-10 items-center font-semibold underline" @click="prune">{{ t('discover.saved.clear', gone.length) }}</button></p>

    <!-- A phone shows small tickets, several to a screen; wider screens the full cards. -->
    <div v-if="pending" aria-busy="true"><span class="sr-only" role="status">{{ t('common.loading') }}</span><div class="mt-5 space-y-3 sm:hidden"><div v-for="n in 4" :key="n" class="skel h-[7.5rem] rounded-card" /></div><div class="mt-8 grid gap-6 max-sm:hidden sm:grid-cols-2 xl:grid-cols-3"><EventCardSkeleton v-for="n in 3" :key="n" /></div></div>
    <div v-else-if="failed" class="mt-8 rounded-panel bg-tint p-8 text-center sm:p-10" role="alert">
      <h2 class="font-display text-2xl font-semibold">{{ t('discover.saved.error') }}</h2>
      <p class="mx-auto mt-2 max-w-md text-mute">{{ t('discover.events.error.body') }}</p>
      <UiAppButton variant="night" class="mt-6" @click="retry"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('common.retry') }}</UiAppButton>
    </div>
    <div v-else-if="!list.length" class="mx-auto mt-16 max-w-md text-center"><Heart class="mx-auto h-8 w-8 text-mute" :stroke-width="1.5" aria-hidden /><h2 class="mt-4 font-display text-2xl font-semibold">{{ t('discover.saved.emptyTitle') }}</h2><p class="mt-2 text-mute">{{ t('discover.saved.emptyBody') }}</p><UiAppButton :to="localePath('/events')" class="mt-6">{{ t('discover.saved.find') }}</UiAppButton></div>
    <template v-else>
      <div v-if="upcoming.length" class="mt-5 space-y-3 sm:hidden"><MeSavedEvent v-for="e in upcoming" :key="e.id" :event="e" /></div>
      <div v-if="upcoming.length" class="mt-8 grid max-sm:hidden gap-6 sm:grid-cols-2 xl:grid-cols-3"><EventCard v-for="e in upcoming" :key="e.id" :event="e" /></div>
      <template v-if="past.length"><h2 class="mt-10 border-t-2 border-ink pt-4 font-display text-3xl font-semibold sm:mt-16">{{ t('discover.saved.past') }}</h2><div class="mt-4 space-y-3 sm:hidden"><MeSavedEvent v-for="e in past" :key="e.id" :event="e" /></div><div class="mt-4 grid max-sm:hidden gap-6 sm:grid-cols-2 xl:grid-cols-3"><EventCard v-for="e in past" :key="e.id" :event="e" /></div></template>
      <div v-if="signedIn && (feed.hasMore.value || feed.moreFailed.value)" class="mt-10 text-center">
        <p v-if="feed.moreFailed.value" class="mb-3 text-sm text-bad" role="alert">{{ t('discover.events.moreFailed') }}</p>
        <UiAppButton variant="outline" class="w-full sm:w-auto" :disabled="feed.loadingMore.value" @click="feed.loadMore()">{{ feed.loadingMore.value ? t('common.loading') : feed.moreFailed.value ? t('common.retry') : t('discover.events.loadMore') }}</UiAppButton>
      </div>
    </template>
  </div>
</template>
