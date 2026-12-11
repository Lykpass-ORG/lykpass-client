<script setup lang="ts">
import type { LykEvent } from '~/types'
// One line of the listings: the date stub, the event, when the doors open and the price.
const props = defineProps<{ event: LykEvent }>()
const { t } = useI18n()
const localePath = useLocalePath()
const from = computed(() => priceFrom(props.event.tiers))
</script>

<template>
  <NuxtLink :to="localePath(`/events/${event.slug}`)" class="group grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 border-b border-line py-4 transition-colors duration-150 hover:bg-surface sm:grid-cols-[4rem_6rem_minmax(0,1fr)_auto_7rem] sm:gap-x-6 sm:px-3">
    <p class="flex flex-col items-center text-center">
      <span class="stub-day text-[2.25rem] text-ink">{{ fmtDate(event.startsAt, { day: '2-digit' }) }}</span>
      <span class="mt-1 text-sm font-medium text-brand-ink">{{ fmtDate(event.startsAt, { month: 'short' }) }}</span>
    </p>
    <img :src="event.image" alt="" loading="lazy" class="hidden aspect-[3/2] w-full rounded-tag object-cover sm:block" />
    <div class="min-w-0">
      <!-- On phones the title may take two lines and the price sits under the venue, so titles aren't cut to a few letters. -->
      <h3 class="line-clamp-2 font-display text-2xl font-semibold leading-tight sm:truncate sm:leading-none">{{ event.title }}</h3>
      <p class="mt-1.5 truncate text-sm text-mute">{{ event.venue }}, {{ event.city }}</p>
      <p class="tabular mt-1.5 font-display text-lg font-semibold leading-none sm:hidden">
        <span v-if="from === null" class="text-bad">{{ t('site.card.soldOut') }}</span>
        <template v-else>{{ naira(from, event.currency) }}</template>
      </p>
    </div>
    <p class="meta hidden sm:block">{{ fmtDate(event.startsAt, { weekday: 'short' }) }} {{ fmtTime(event.startsAt) }}</p>
    <p class="tabular hidden text-right font-display text-xl font-semibold leading-none sm:block">
      <span v-if="from === null" class="text-bad">{{ t('site.card.soldOut') }}</span>
      <template v-else>{{ naira(from, event.currency) }}</template>
    </p>
  </NuxtLink>
</template>
