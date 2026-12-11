<script setup lang="ts">
import { Heart, Radio } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
const props = defineProps<{ event: LykEvent; reasons?: string[]; compact?: boolean }>()
const { t } = useI18n()
const localePath = useLocalePath()
const from = computed(() => priceFrom(props.event.tiers))
const soldOut = computed(() => from.value === null)
const savedList = useSaved()
const toggleSaved = useToggleSaved()
const isSaved = computed(() => savedList.value.includes(props.event.slug))
</script>

<template>
  <!-- A ticket: the picture, a tear line with a notch at each edge, then the date stub beside the details. -->
  <NuxtLink :to="localePath(`/events/${event.slug}`)" class="group relative flex h-full flex-col rounded-card bg-surface ring-1 ring-line transition-shadow duration-200 ease-expo hover:shadow-lift">
    <div class="relative aspect-[16/10] overflow-hidden rounded-t-card bg-tint">
      <img :src="event.image" :alt="event.title" loading="lazy" class="h-full w-full object-cover" />
      <button type="button" class="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-surface/95 transition-transform duration-150 ease-expo active:scale-95" :aria-pressed="isSaved" :aria-label="isSaved ? t('site.card.unsave', { title: event.title }) : t('site.card.save', { title: event.title })" @click.prevent.stop="toggleSaved(event.slug)"><Heart class="h-[1.125rem] w-[1.125rem] transition-colors" :stroke-width="1.5" :class="isSaved ? 'fill-brand text-brand' : 'text-ink'" aria-hidden /></button>
      <div class="absolute left-3 top-3 flex gap-2">
        <UiStatusBadge v-if="event.status !== 'scheduled'" :status="event.status" />
        <span v-if="event.format !== 'in-person'" class="inline-flex items-center gap-1 rounded-tag bg-night/90 px-2 py-1 text-xs font-medium text-white">
          <Radio class="h-3 w-3" :stroke-width="1.5" aria-hidden /> {{ formatLabel(event.format) }}
        </span>
      </div>
    </div>
    <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
    <div class="grid flex-1 grid-cols-[4rem_minmax(0,1fr)]">
      <p class="flex flex-col items-center border-r border-line px-2 py-4 text-center">
        <span class="meta">{{ fmtDate(event.startsAt, { weekday: 'short' }) }}</span>
        <span class="stub-day mt-1 text-[2.5rem] text-ink">{{ fmtDate(event.startsAt, { day: '2-digit' }) }}</span>
        <span class="mt-1 text-sm font-medium text-brand-ink">{{ fmtDate(event.startsAt, { month: 'short' }) }}</span>
      </p>
      <div class="flex min-w-0 flex-col p-4">
        <h3 class="font-display text-2xl font-semibold leading-none">{{ event.title }}</h3>
        <p class="mt-2 text-sm text-mute">{{ event.venue }}, {{ event.city }}</p>
        <ul v-if="reasons?.length" class="mt-3 flex flex-wrap gap-1.5" :aria-label="t('site.card.why')">
          <li v-for="r in reasons" :key="r" class="rounded-tag bg-tint px-2 py-1 text-xs font-medium text-ink-2">{{ r }}</li>
        </ul>
        <div class="mt-auto flex items-baseline justify-between gap-3 pt-4">
          <p class="tabular font-display text-2xl font-semibold leading-none">
            <template v-if="soldOut"><span class="text-bad">{{ t('site.card.soldOut') }}</span></template>
            <template v-else><span class="mr-1.5 font-sans text-xs font-normal text-mute">{{ t('site.card.from') }}</span>{{ naira(from!, event.currency) }}</template>
          </p>
          <span class="meta">{{ fmtTime(event.startsAt) }}</span>
        </div>
      </div>
    </div>
  </NuxtLink>
</template>
