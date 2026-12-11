<script setup lang="ts">
import { Flame, Heart, Radio } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
const props = defineProps<{ event: LykEvent; reasons?: string[] }>()
const { t } = useI18n()
const localePath = useLocalePath()
const offer = computed(() => eventOffer(props.event))
const over = computed(() => offer.value.state === 'cancelled' || offer.value.state === 'ended')
const zone = computed(() => props.event.timezone)
const place = computed(() => placeLabel(props.event))
const saved = useSavedEvents()
const isSaved = saved.savedState(() => props.event)
const tag = 'inline-flex items-center gap-1 rounded-tag px-2 py-1 text-xs font-medium'
</script>

<template>
  <!-- A ticket: the picture, a tear line with a notch at each edge, then the date stub beside the details. -->
  <NuxtLink :to="localePath(`/events/${event.slug}`)" class="group relative flex h-full flex-col rounded-card bg-surface ring-1 ring-line transition-shadow duration-200 ease-expo hover:shadow-lift">
    <div class="relative aspect-[16/10] overflow-hidden rounded-t-card bg-tint">
      <img :src="event.image" :alt="event.title" loading="lazy" decoding="async" width="640" height="400" class="h-full w-full object-cover" :class="over ? 'grayscale' : ''" />
      <button type="button" class="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-surface/95 transition-transform duration-150 ease-expo before:absolute before:-inset-1.5 before:content-[''] active:scale-95" :aria-pressed="isSaved" :aria-label="isSaved ? t('site.card.unsave', { title: event.title }) : t('site.card.save', { title: event.title })" @click.prevent.stop="saved.toggle(event)"><Heart class="h-[1.125rem] w-[1.125rem] transition-colors" :stroke-width="1.5" :class="isSaved ? 'fill-brand text-brand' : 'text-ink'" aria-hidden /></button>
      <div class="absolute left-3 top-3 flex max-w-[calc(100%-4.5rem)] flex-wrap gap-1.5">
        <UiStatusBadge v-if="over" :status="offer.state === 'cancelled' ? 'cancelled' : 'ended'" />
        <template v-else>
          <span v-if="offer.state === 'sold-out'" :class="tag" class="bg-bad-tint text-bad">{{ t('site.card.soldOut') }}</span>
          <span v-else-if="event.popularity >= 80 && offer.state === 'on-sale'" :class="tag" class="bg-brand text-on-brand"><Flame class="h-3 w-3" :stroke-width="1.5" aria-hidden /> {{ t('site.card.sellingFast') }}</span>
          <span v-if="offer.from === 0" :class="tag" class="bg-ok-tint text-ok">{{ t('common.free') }}</span>
        </template>
        <span v-if="event.format !== 'in-person'" :class="tag" class="bg-night/90 text-white"><Radio class="h-3 w-3" :stroke-width="1.5" aria-hidden /> {{ formatLabel(event.format) }}</span>
      </div>
    </div>
    <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
    <div class="grid flex-1 grid-cols-[4rem_minmax(0,1fr)]">
      <p class="flex flex-col items-center border-r border-line px-2 py-4 text-center">
        <span class="meta">{{ fmtDate(event.startsAt, { weekday: 'short' }, zone) }}</span>
        <span class="stub-day mt-1 text-[2.5rem] text-ink">{{ fmtDate(event.startsAt, { day: '2-digit' }, zone) }}</span>
        <span class="mt-1 text-sm font-medium text-brand-ink">{{ fmtDate(event.startsAt, { month: 'short' }, zone) }}</span>
      </p>
      <div class="flex min-w-0 flex-col p-4">
        <h3 class="line-clamp-3 font-display text-2xl font-semibold leading-none [overflow-wrap:anywhere]">{{ event.title }}</h3>
        <p v-if="place" class="mt-2 line-clamp-2 text-sm text-mute [overflow-wrap:anywhere]">{{ place }}</p>
        <ul v-if="reasons?.length" class="mt-3 flex flex-wrap gap-1.5" :aria-label="t('site.card.why')">
          <li v-for="r in reasons" :key="r" class="rounded-tag bg-tint px-2 py-1 text-xs font-medium text-ink-2">{{ r }}</li>
        </ul>
        <div class="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-4">
          <p class="tabular font-display text-2xl font-semibold leading-none" :class="over ? 'text-mute' : ''">
            <span v-if="offer.from === null" :class="over ? '' : 'text-bad'">{{ offer.state === 'sold-out' ? t('site.card.soldOut') : over ? statusLabel(offer.state === 'cancelled' ? 'cancelled' : 'ended') : t('site.card.salesEnded') }}</span>
            <template v-else-if="offer.from === 0">{{ t('common.free') }}</template>
            <template v-else><span class="mr-1.5 font-sans text-xs font-normal text-mute">{{ t('site.card.from') }}</span>{{ fmtNaira(offer.from, event.currency) }}</template>
          </p>
          <span class="meta">{{ fmtTime(event.startsAt, zone) }} {{ zoneLabel(zone, event.startsAt) }}</span>
        </div>
      </div>
    </div>
  </NuxtLink>
</template>
