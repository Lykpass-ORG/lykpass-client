<script setup lang="ts">
import { CalendarPlus, MapPin, QrCode, ReceiptText, Ticket } from 'lucide-vue-next'
import type { Outing } from '~/composables/useMe'
/*
 * Where someone goes next, as the ticket itself: the picture, when and where, and on the stub the code.
 * Every order they have for that event is in it. One press shows the code full screen.
 * On a phone the stub is below the tear line: the one button that matters, then the rest in a row of three.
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
const links = computed(() => [
  way.value ? { id: 'directions', to: way.value, out: true, icon: MapPin, label: t('tickets.directions') } : { id: 'event', to: page.value, out: false, icon: Ticket, label: t('me.home.eventPage') },
  ...(live.value ? [] : [{ id: 'calendar', to: calendar(e.value), out: true, icon: CalendarPlus, label: t('tickets.addToCalendar') }]),
  { id: one.value ? 'details' : 'tickets', to: details.value, out: false, icon: ReceiptText, label: one.value ? t('me.home.details') : t('me.home.allTickets') },
])
const tag = computed(() => ({ now: live.value || days.value <= 0, label: live.value ? t('me.home.now') : upperFirst(untilLabel(days.value)) }))
const quiet = 'inline-flex min-h-11 items-center gap-2 rounded-ctl px-3 text-[0.95rem] font-medium text-white/90 transition-colors duration-150 hover:bg-white/10'
</script>

<template>
  <article class="on-ink relative rounded-panel bg-night text-white shadow-lift ring-1 ring-white/5 md:grid md:grid-cols-[minmax(0,1fr)_14.5rem]" :aria-label="t('me.home.nextEvent')">
    <div class="min-w-0 xl:grid xl:grid-cols-[14rem_minmax(0,1fr)]">
      <div class="relative h-32 overflow-hidden rounded-t-panel bg-night-2 sm:h-44 md:rounded-tr-none xl:h-full xl:rounded-bl-panel">
        <NuxtLink :to="page" tabindex="-1" aria-hidden="true"><img :src="e.image_url || DEFAULT_COVER" alt="" class="absolute inset-0 h-full w-full object-cover" width="640" height="400" decoding="async"></NuxtLink>
        <!-- On a phone the countdown sits on the picture, so the name starts higher up. -->
        <p class="pointer-events-none absolute bottom-3 left-4 rounded-tag px-2.5 py-1 text-sm font-semibold md:hidden" :class="tag.now ? 'bg-brand text-on-brand' : 'bg-night text-white'">{{ tag.label }}</p>
      </div>
      <div class="flex min-w-0 flex-col p-4 sm:p-7">
        <p class="mb-3 max-md:hidden"><span class="inline-block rounded-tag px-2.5 py-1 text-sm font-semibold" :class="tag.now ? 'bg-brand text-on-brand' : 'bg-white/15 text-white'">{{ tag.label }}</span></p>
        <h2 class="text-balance font-display text-[2rem] font-semibold leading-none [overflow-wrap:anywhere] sm:text-5xl"><NuxtLink :to="page" class="underline-offset-4 hover:underline">{{ e.title }}</NuxtLink></h2>
        <p class="mt-2.5 sm:mt-3">{{ when }}</p>
        <p v-if="place" class="text-mute-on-ink [overflow-wrap:anywhere]">{{ place }}</p>
        <div class="-mx-3 mt-auto flex flex-wrap gap-x-1 pt-5 max-md:hidden">
          <NuxtLink v-for="l in links" :key="l.id" :to="l.to" :target="l.out ? '_blank' : undefined" :class="quiet"><component :is="l.icon" class="h-4 w-4 shrink-0" aria-hidden /> {{ l.label }}</NuxtLink>
        </div>
      </div>
    </div>
    <!-- The stub on a phone. -->
    <div class="relative border-t-[1.5px] border-dashed border-white/25 p-4 pb-2 md:hidden">
      <span class="ticket-notch ticket-notch-l -top-[8px]" aria-hidden="true" /><span class="ticket-notch ticket-notch-r -top-[8px]" aria-hidden="true" />
      <UiAppButton v-if="codes.length" size="lg" block @click="emit('show')"><QrCode class="h-5 w-5 shrink-0" aria-hidden /> {{ t('me.home.show', { n: codes.length }, codes.length) }}</UiAppButton>
      <div class="-mx-2 mt-1.5 grid auto-cols-fr grid-flow-col">
        <NuxtLink v-for="l in links" :key="l.id" :to="l.to" :target="l.out ? '_blank' : undefined" class="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1.5 rounded-ctl px-1 py-2 text-center text-[0.8rem] font-medium leading-tight text-white/90 transition-colors duration-150 active:bg-white/10"><component :is="l.icon" class="h-5 w-5 shrink-0" :stroke-width="1.5" aria-hidden /> <span class="max-w-full [overflow-wrap:anywhere]">{{ t(`me.home.short.${l.id}`) }}</span></NuxtLink>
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
