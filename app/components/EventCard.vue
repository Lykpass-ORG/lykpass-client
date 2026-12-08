<script setup lang="ts">
import { Calendar, Heart, MapPin, Radio } from 'lucide-vue-next'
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
  <NuxtLink :to="localePath(`/events/${event.slug}`)" class="group flex h-full flex-col overflow-hidden rounded-[var(--radius-panel)] bg-surface ring-1 ring-line transition-[box-shadow,transform] duration-500 ease-expo hover:-translate-y-1 hover:shadow-soft">
    <div class="relative aspect-[16/10] overflow-hidden bg-tint">
      <img :src="event.image" :alt="event.title" loading="lazy" class="h-full w-full object-cover transition-transform duration-700 ease-expo group-hover:scale-[1.04]" />
      <button type="button" class="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-surface/90 shadow-soft backdrop-blur transition-transform hover:scale-105 active:scale-95" :aria-pressed="isSaved" :aria-label="isSaved ? t('site.card.unsave', { title: event.title }) : t('site.card.save', { title: event.title })" @click.prevent.stop="toggleSaved(event.slug)"><Heart class="h-[1.1rem] w-[1.1rem] transition-colors" :class="isSaved ? 'fill-brand text-brand' : 'text-ink'" aria-hidden /></button>
      <div class="absolute left-3 top-3 flex gap-2">
        <UiStatusBadge v-if="event.status !== 'scheduled'" :status="event.status" />
        <span v-if="event.format !== 'in-person'" class="inline-flex items-center gap-1 rounded-full bg-night/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          <Radio class="h-3 w-3" aria-hidden /> {{ formatLabel(event.format) }}
        </span>
      </div>
    </div>
    <div class="flex flex-1 flex-col p-5">
      <p class="flex items-center gap-1.5 text-[0.82rem] font-medium text-brand-ink">
        <Calendar class="h-3.5 w-3.5" aria-hidden /> {{ fmtDate(event.startsAt) }} · {{ fmtTime(event.startsAt) }}
      </p>
      <h3 class="mt-2 font-display text-xl font-bold leading-tight">{{ event.title }}</h3>
      <p class="mt-1.5 flex items-center gap-1.5 text-sm text-mute"><MapPin class="h-3.5 w-3.5 shrink-0" aria-hidden /> {{ event.venue }}, {{ event.city }}</p>
      <ul v-if="reasons?.length" class="mt-3 flex flex-wrap gap-1.5" :aria-label="t('site.card.why')">
        <li v-for="r in reasons" :key="r" class="rounded-full bg-tint px-2.5 py-1 text-xs font-medium text-ink-2">{{ r }}</li>
      </ul>
      <div class="mt-auto flex items-end justify-between pt-5">
        <p class="tabular font-display text-lg font-bold">
          <template v-if="soldOut"><span class="text-bad">{{ t('site.card.soldOut') }}</span></template>
          <template v-else><span class="text-xs font-medium text-mute">{{ t('site.card.from') }} </span>{{ naira(from!) }}</template>
        </p>
        <span class="text-sm font-semibold text-brand-ink group-hover:underline">{{ t('site.card.view') }}</span>
      </div>
    </div>
  </NuxtLink>
</template>
