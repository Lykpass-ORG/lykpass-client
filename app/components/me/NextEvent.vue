<script setup lang="ts">
import { CalendarPlus, MapPin, QrCode, ReceiptText, Ticket } from 'lucide-vue-next'
import type { Outing } from '~/composables/useMe'
/*
 * Where someone goes next, as the ticket itself: the picture, when and where, and on the stub the code.
 * Every order they have for that event is in it. One press shows the code full screen.
 */
const props = defineProps<{ outing: Outing; now: number }>()
const emit = defineEmits<{ show: [] }>()
const { t } = useI18n()
const localePath = useLocalePath()
const { calendar, directions } = useOutingLinks()
const e = computed(() => props.outing.event)
const codes = computed(() => props.outing.tickets.filter((x) => x.code))
/** The first one still to be scanned. */
const front = computed(() => codes.value.find((x) => !x.checked_in_at) ?? codes.value[0])
const live = computed(() => onNow(e.value, props.now))
const days = computed(() => daysUntil(e.value, props.now))
const when = computed(() => upperFirst(`${fmtDate(e.value.starts_at, { weekday: 'long', day: 'numeric', month: 'long' }, e.value.timezone)}, ${fmtTime(e.value.starts_at, e.value.timezone)} ${zoneLabel(e.value.timezone, e.value.starts_at)}`))
const place = computed(() => (e.value.format === 'ONLINE' ? t('me.home.online') : [e.value.venue, e.value.city].filter(Boolean).join(', ')))
const way = computed(() => directions(e.value))
const one = computed(() => props.outing.orders.length === 1)
const page = computed(() => localePath(`/events/${e.value.slug}`))
const details = computed(() => localePath(one.value ? `/orders/${props.outing.orders[0]!.id}` : '/tickets'))
const quiet = 'inline-flex min-h-11 items-center gap-2 rounded-ctl px-3 text-[0.95rem] font-medium text-white/90 transition-colors duration-150 hover:bg-white/10'
</script>

<template>
  <article class="on-ink relative rounded-panel bg-night text-white shadow-lift ring-1 ring-white/5 md:grid md:grid-cols-[minmax(0,1fr)_14.5rem]" :aria-label="t('me.home.nextEvent')">
    <div class="min-w-0 xl:grid xl:grid-cols-[14rem_minmax(0,1fr)]">
      <NuxtLink :to="page" class="relative block h-36 overflow-hidden rounded-t-panel bg-night-2 sm:h-44 md:rounded-tr-none xl:h-full xl:rounded-bl-panel" tabindex="-1" aria-hidden="true">
        <img :src="e.image_url || DEFAULT_COVER" alt="" class="absolute inset-0 h-full w-full object-cover" width="640" height="400" decoding="async">
      </NuxtLink>
      <div class="flex min-w-0 flex-col p-5 sm:p-7">
        <p><span class="inline-block rounded-tag px-2.5 py-1 text-sm font-semibold" :class="live || days <= 0 ? 'bg-brand text-on-brand' : 'bg-white/15 text-white'">{{ live ? t('me.home.now') : upperFirst(untilLabel(days)) }}</span></p>
        <h2 class="mt-3 text-balance font-display text-4xl font-semibold leading-none [overflow-wrap:anywhere] sm:text-5xl"><NuxtLink :to="page" class="underline-offset-4 hover:underline">{{ e.title }}</NuxtLink></h2>
        <p class="mt-3">{{ when }}</p>
        <p v-if="place" class="text-mute-on-ink [overflow-wrap:anywhere]">{{ place }}</p>
        <UiAppButton v-if="codes.length" size="lg" class="mt-5 md:!hidden" block @click="emit('show')"><QrCode class="h-5 w-5 shrink-0" aria-hidden /> {{ t('me.home.show', { n: codes.length }, codes.length) }}</UiAppButton>
        <div class="-mx-3 mt-3 flex flex-wrap gap-x-1 md:mt-auto md:pt-5">
          <NuxtLink v-if="way" :to="way" target="_blank" :class="quiet"><MapPin class="h-4 w-4 shrink-0" aria-hidden /> {{ t('tickets.directions') }}</NuxtLink>
          <NuxtLink v-else :to="page" :class="quiet"><Ticket class="h-4 w-4 shrink-0" aria-hidden /> {{ t('me.home.eventPage') }}</NuxtLink>
          <NuxtLink v-if="!live" :to="calendar(e)" target="_blank" :class="quiet"><CalendarPlus class="h-4 w-4 shrink-0" aria-hidden /> {{ t('tickets.addToCalendar') }}</NuxtLink>
          <NuxtLink :to="details" :class="quiet"><ReceiptText class="h-4 w-4 shrink-0" aria-hidden /> {{ one ? t('me.home.details') : t('me.home.allTickets') }}</NuxtLink>
        </div>
      </div>
    </div>
    <!-- The stub, from tablets up: the code is right there, and opens full screen. -->
    <div v-if="front" class="relative hidden flex-col items-center justify-center border-l-[1.5px] border-dashed border-white/25 p-6 text-center md:flex">
      <span class="ticket-notch ticket-notch-t -left-[8px]" aria-hidden="true" /><span class="ticket-notch ticket-notch-b -left-[8px]" aria-hidden="true" />
      <button type="button" class="group w-full max-w-[10.5rem] rounded-card" :aria-label="t('me.home.showFor', { title: e.title })" @click="emit('show')">
        <span class="block overflow-hidden rounded-card bg-white p-1.5 transition-transform duration-200 ease-expo group-hover:scale-[1.03]"><TicketQr :value="ticketQrText(front.code!)" /></span>
        <span class="mt-2.5 block text-sm font-medium underline-offset-4 group-hover:underline">{{ t('me.home.tapCode') }}</span>
      </button>
      <p class="mt-1 text-sm text-mute-on-ink">{{ t('me.home.nTickets', { n: codes.length }, codes.length) }}</p>
    </div>
  </article>
</template>
