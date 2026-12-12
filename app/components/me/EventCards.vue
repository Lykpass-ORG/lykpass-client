<script setup lang="ts">
import { isOver } from '~/composables/useEventOps'
/*
 * A row of up to three events on Home: `saved` (what they saved and can still go to; nothing at all when there
 * is none) or `ideas` (what is on soon, for someone with nothing booked). Only put it on the page once the
 * session is known: the list is read as it appears.
 */
const props = defineProps<{ kind: 'saved' | 'ideas' }>()
const { t } = useI18n()
const localePath = useLocalePath()
const saved = props.kind === 'saved'
const feed = useEventFeed(`me-${props.kind}`, () => (saved ? '/events/saved' : '/events?upcoming=true'), { auth: saved, limit: saved ? 12 : 3, clientOnly: true })
const list = computed(() => feed.items.value.filter((e) => !isOver(e)).slice(0, 3))
// What they saved they know already: on a phone small tickets do. New ones to choose from get the full card.
const rows = saved ? 'mt-2 space-y-3 sm:hidden' : ''
const cards = 'mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3 sm:max-xl:[&>*:nth-child(3)]:hidden'
</script>

<template>
  <section v-if="!saved || list.length" :aria-labelledby="`h-${kind}`">
    <div class="flex flex-wrap items-end justify-between gap-x-4">
      <h2 :id="`h-${kind}`" class="font-display text-3xl font-semibold leading-tight">{{ t(saved ? 'me.home.savedTitle' : 'me.home.findTitle') }}</h2>
      <NuxtLink v-if="list.length" :to="localePath(saved ? '/saved' : '/events')" class="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t(saved ? 'me.home.allSaved' : 'me.home.browse') }}</NuxtLink>
    </div>
    <div v-if="list.length && saved" :class="rows"><MeSavedEvent v-for="e in list" :key="e.id" :event="e" /></div>
    <div v-if="list.length" :class="[cards, saved ? 'max-sm:hidden' : '']"><EventCard v-for="e in list" :key="e.id" :event="e" /></div>
    <div v-else-if="feed.pending.value" :class="cards" aria-busy="true"><EventCardSkeleton v-for="n in 3" :key="n" /></div>
    <UiAppButton v-else class="mt-4" :to="localePath('/events')">{{ t('me.home.browse') }}</UiAppButton>
  </section>
</template>
