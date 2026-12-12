<script setup lang="ts">
import { Heart } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
/*
 * An event as a small ticket, for lists of events someone has picked before (Saved), where a phone should show
 * several at once: the picture on the stub, then when, what and where. <EventCard> is for choosing between new ones.
 */
const props = defineProps<{ event: LykEvent }>()
const { t } = useI18n()
const localePath = useLocalePath()
const offer = computed(() => eventOffer(props.event))
const over = computed(() => offer.value.state === 'cancelled' || offer.value.state === 'ended')
const place = computed(() => placeLabel(props.event))
const when = computed(() => `${fmtDate(props.event.startsAt, { weekday: 'short', day: 'numeric', month: 'short' }, props.event.timezone)}, ${fmtTime(props.event.startsAt, props.event.timezone)}`)
const price = computed(() => {
  const o = offer.value
  if (over.value) return statusLabel(o.state === 'cancelled' ? 'cancelled' : 'ended')
  if (o.from === null) return t(o.state === 'sold-out' ? 'site.card.soldOut' : 'site.card.salesEnded')
  return o.from === 0 ? t('common.free') : `${t('site.card.from')} ${fmtNaira(o.from, props.event.currency)}`
})
const saved = useSavedEvents()
const isSaved = saved.savedState(() => props.event)
</script>

<template>
  <article class="relative rounded-card bg-surface ring-1 ring-line">
    <NuxtLink :to="localePath(`/events/${event.slug}`)" class="grid min-h-[7.5rem] grid-cols-[6rem_minmax(0,1fr)] rounded-card transition-colors duration-150 active:bg-tint">
      <span class="relative overflow-hidden rounded-l-card bg-tint"><img :src="event.image" alt="" loading="lazy" decoding="async" width="192" height="240" class="absolute inset-0 h-full w-full object-cover" :class="over ? 'grayscale' : ''"></span>
      <span class="relative flex min-w-0 flex-col justify-center border-l-[1.5px] border-dashed border-line py-3 pl-3.5 pr-3">
        <span class="ticket-notch ticket-notch-t -left-[8px]" aria-hidden="true" /><span class="ticket-notch ticket-notch-b -left-[8px]" aria-hidden="true" />
        <span class="pr-9 text-sm font-medium" :class="over ? 'text-mute' : 'text-brand-ink'">{{ when }}</span>
        <h3 class="mt-1 line-clamp-2 pr-6 font-display text-xl font-semibold leading-[1.1] [overflow-wrap:anywhere]">{{ event.title }}</h3>
        <span v-if="place" class="mt-1 truncate text-sm text-mute">{{ place }}</span>
        <span class="tabular mt-1 text-sm font-medium" :class="over ? 'text-mute' : offer.from === null ? 'text-bad' : ''">{{ price }}</span>
      </span>
    </NuxtLink>
    <button type="button" class="absolute right-0.5 top-0.5 grid h-11 w-11 place-items-center rounded-full transition-transform duration-150 ease-expo active:scale-90" :aria-pressed="isSaved" :aria-label="isSaved ? t('site.card.unsave', { title: event.title }) : t('site.card.save', { title: event.title })" @click="saved.toggle(event)"><Heart class="h-5 w-5 transition-colors" :stroke-width="1.5" :class="isSaved ? 'fill-brand text-brand' : 'text-ink'" aria-hidden /></button>
  </article>
</template>
