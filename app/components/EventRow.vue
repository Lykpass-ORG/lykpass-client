<script setup lang="ts">
import type { LykEvent } from '~/types'
// One line of the listings: the date stub, the event, when the doors open and the price.
const props = defineProps<{ event: LykEvent }>()
const { t } = useI18n()
const localePath = useLocalePath()
const offer = computed(() => eventOffer(props.event))
const zone = computed(() => props.event.timezone)
const place = computed(() => placeLabel(props.event))
const price = computed(() => (offer.value.from === null ? t(offer.value.state === 'sold-out' ? 'site.card.soldOut' : 'site.card.salesEnded') : naira(offer.value.from, props.event.currency)))
</script>

<template>
  <NuxtLink :to="localePath(`/events/${event.slug}`)" class="group grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 border-b border-line py-4 transition-colors duration-150 hover:bg-surface active:bg-surface sm:grid-cols-[4rem_6rem_minmax(0,1fr)_auto_7rem] sm:gap-x-6 sm:px-3">
    <p class="flex flex-col items-center text-center">
      <span class="stub-day text-[2.25rem] text-ink">{{ fmtDate(event.startsAt, { day: '2-digit' }, zone) }}</span>
      <span class="mt-1 text-sm font-medium text-brand-ink">{{ fmtDate(event.startsAt, { month: 'short' }, zone) }}</span>
    </p>
    <img :src="event.image" alt="" loading="lazy" decoding="async" width="192" height="128" class="hidden aspect-[3/2] w-full rounded-tag bg-tint object-cover sm:block" />
    <div class="min-w-0">
      <!-- On phones the title may take two lines and the price sits under the venue, so titles aren't cut to a few letters. -->
      <h3 class="line-clamp-2 font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere] sm:truncate sm:leading-none">{{ event.title }}</h3>
      <p v-if="place" class="mt-1.5 truncate text-sm text-mute">{{ place }}</p>
      <p class="tabular mt-1.5 font-display text-lg font-semibold leading-none sm:hidden">
        <span :class="offer.from === null ? 'text-bad' : ''">{{ price }}</span>
      </p>
    </div>
    <p class="meta hidden sm:block">{{ fmtDate(event.startsAt, { weekday: 'short' }, zone) }} {{ fmtTime(event.startsAt, zone) }} {{ zoneLabel(zone, event.startsAt) }}</p>
    <p class="tabular hidden text-right font-display text-xl font-semibold leading-none sm:block">
      <span :class="offer.from === null ? 'text-bad' : ''">{{ price }}</span>
    </p>
  </NuxtLink>
</template>
