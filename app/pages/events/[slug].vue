<script setup lang="ts">
import { Heart, BadgeCheck, Calendar, Car, Clock, MapPin, Minus, Plus, Radio, RotateCcw, ShieldAlert, Users } from 'lucide-vue-next'
import { events, getEvent } from '~/data/events'
import { admitsLabel } from '~/data/tierPresets'
import { bookingBlock, isPublic } from '~/composables/useEventOps'

const route = useRoute()
const event = computed(() => getEvent(String(route.params.slug)))
useHead(() => ({ title: `${event.value?.title ?? 'Event'} · Lykpass` }))

const cart = useCart()
const qty = reactive<Record<string, number>>({})
watch(event, () => Object.keys(qty).forEach((k) => delete qty[k]))
const step = (id: string, d: number, max: number, remaining: number) => { qty[id] = Math.max(0, Math.min(Math.min(max, remaining), (qty[id] ?? 0) + d)) }
const lines = computed(() => event.value!.tiers.filter((t) => (qty[t.id] ?? 0) > 0).map((t) => ({ tier: t, qty: qty[t.id]! })))
const total = computed(() => lines.value.reduce((s, l) => s + l.tier.price * l.qty, 0))
const count = computed(() => lines.value.reduce((s, l) => s + l.qty, 0))
const people = computed(() => lines.value.reduce((s, l) => s + l.qty * l.tier.groupSize, 0))
const checkout = () => {
  cart.value = { slug: event.value!.slug, lines: lines.value.map((l) => ({ tierId: l.tier.id, qty: l.qty })) }
  navigateTo('/checkout')
}
const savedList = useSaved()
const toggleSaved = useToggleSaved()
const isSaved = computed(() => !!event.value && savedList.value.includes(event.value.slug))
const block = computed(() => (event.value ? bookingBlock(event.value) : null))
const bookable = computed(() => !block.value)
const similar = computed(() => events.filter((e) => isPublic(e) && e.id !== event.value!.id && (e.category === event.value!.category || e.city === event.value!.city)).slice(0, 3))
</script>

<template>
  <div v-if="!event || !isPublic(event)" class="mx-auto max-w-md px-5 pt-20 text-center"><BrandBoron :size="72" class="mx-auto" /><h1 class="mt-4 font-display text-3xl font-extrabold">Event not found</h1><p class="mt-2 text-mute">It may be under review, unpublished, or the link is wrong.</p><UiAppButton to="/events" class="mt-6">Browse events</UiAppButton></div>
  <div v-else class="mx-auto max-w-[78rem] px-5 pt-8 sm:px-8">
    <NuxtLink to="/events" class="text-sm font-medium text-mute hover:text-brand-ink">← All events</NuxtLink>
    <div class="relative mt-4 overflow-hidden rounded-[2rem] bg-night">
      <img :src="event.image" :alt="event.title" class="aspect-[4/5] w-full object-cover opacity-90 sm:aspect-[21/8]" />
      <div class="absolute inset-0 bg-gradient-to-t from-night/90 via-night/20 to-transparent" />
      <button v-if="event" type="button" class="absolute right-4 top-4 inline-flex items-center gap-2 rounded-full bg-surface/90 px-4 py-2.5 text-sm font-semibold text-ink shadow-soft backdrop-blur hover:bg-surface" :aria-pressed="isSaved" @click="toggleSaved(event.slug)"><Heart class="h-4 w-4" :class="isSaved ? 'fill-brand text-brand' : ''" aria-hidden /> {{ isSaved ? 'Saved' : 'Save' }}</button>
      <div class="absolute inset-x-0 bottom-0 p-5 text-white sm:p-10">
        <div class="mb-3 flex flex-wrap gap-2">
          <UiStatusBadge :status="event.status" />
          <span class="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold backdrop-blur">{{ event.category }}</span>
          <span v-if="event.format !== 'in-person'" class="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold backdrop-blur"><Radio class="h-3 w-3" aria-hidden /> {{ event.format === 'online' ? 'Online' : 'Hybrid' }}</span>
        </div>
        <h1 class="font-display text-4xl font-extrabold leading-[1.02] sm:text-6xl">{{ event.title }}</h1>
        <p class="mt-2 max-w-2xl text-white/80 sm:text-lg">{{ event.summary }}</p>
      </div>
    </div>

    <div class="mt-10 grid gap-10 lg:grid-cols-[1fr_24rem]">
      <div class="space-y-10">
        <ul class="grid gap-4 sm:grid-cols-2" aria-label="Event details">
          <li class="flex gap-3 rounded-3xl bg-tint p-4"><Calendar class="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" aria-hidden /><div><p class="font-semibold">{{ fmtDate(event.startsAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }}</p><p class="text-sm text-mute">{{ fmtTime(event.startsAt) }} to {{ fmtTime(event.endsAt) }}, Lagos time</p></div></li>
          <li class="flex gap-3 rounded-3xl bg-tint p-4"><MapPin class="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" aria-hidden /><div><p class="font-semibold">{{ event.venue }}</p><p class="text-sm text-mute">{{ [event.address, event.city].filter(Boolean).join(', ') }}</p></div></li>
          <li class="flex gap-3 rounded-3xl bg-tint p-4"><Users class="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" aria-hidden /><div><p class="font-semibold">Age guidance</p><p class="text-sm text-mute">{{ event.ageGuidance }}</p></div></li>
          <li class="flex gap-3 rounded-3xl bg-tint p-4"><Car class="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" aria-hidden /><div><p class="font-semibold">{{ event.parking ? 'Parking available' : 'No parking listed' }}</p><p class="text-sm text-mute">Listed by the organizer</p></div></li>
        </ul>

        <section aria-labelledby="about-h">
          <h2 id="about-h" class="font-display text-2xl font-bold">About this event</h2>
          <p class="mt-3 max-w-prose leading-relaxed text-ink-2">{{ event.description }}</p>
          <ul class="mt-4 flex flex-wrap gap-2"><li v-for="t in event.tags" :key="t" class="rounded-full border border-line px-3 py-1 text-sm text-mute">#{{ t }}</li></ul>
        </section>

        <section v-if="event.stream" aria-labelledby="live-h" class="rounded-[var(--radius-panel)] bg-night p-6 text-white">
          <h2 id="live-h" class="flex items-center gap-2 font-display text-xl font-bold"><Radio class="h-5 w-5 text-brand" aria-hidden /> Watch live from your ticket</h2>
          <p class="mt-2 text-mute-on-ink">A Join live button appears on your ticket {{ event.stream.joinOpensMinutesBefore }} minutes before the start. It opens the stream in the Lykluk app, and you don't need a Lykluk account to buy.<template v-if="event.stream.replayDays"> Replay stays available for {{ event.stream.replayDays }} days.</template></p>
        </section>

        <section aria-labelledby="policy-h">
          <h2 id="policy-h" class="font-display text-2xl font-bold">Refund policy</h2>
          <p class="mt-3 flex max-w-prose gap-3 text-ink-2"><RotateCcw class="mt-1 h-4 w-4 shrink-0 text-brand-ink" aria-hidden /> {{ event.refundPolicy }}</p>
        </section>

        <EventQa :event="event" />

        <section class="flex items-center gap-4 rounded-3xl ring-1 ring-line p-5" aria-label="Organizer">
          <div class="grid h-14 w-14 place-items-center rounded-full bg-brand font-display text-xl font-extrabold text-on-brand">{{ event.organizer.name[0] }}</div>
          <div>
            <p class="flex items-center gap-1.5 font-semibold">{{ event.organizer.name }} <BadgeCheck v-if="event.organizer.verified" class="h-4 w-4 text-ok" aria-label="Verified organizer" /></p>
            <p class="text-sm text-mute">{{ event.organizer.events }} events on Lykpass</p>
          </div>
        </section>
      </div>

      <aside class="lg:sticky lg:top-28 lg:self-start" aria-labelledby="tix-h">
        <div class="rounded-[var(--radius-panel)] bg-surface p-5 shadow-soft ring-1 ring-line sm:p-6">
          <h2 id="tix-h" class="font-display text-2xl font-bold">Tickets</h2>
          <div v-if="!bookable" class="mt-4 flex gap-3 rounded-2xl bg-bad-tint p-4 text-sm text-bad"><ShieldAlert class="h-4 w-4 shrink-0" aria-hidden /> {{ block }}</div>
          <ul v-else class="mt-4 space-y-3">
            <li v-for="t in event.tiers" :key="t.id" class="rounded-3xl border p-4 transition-colors" :class="(qty[t.id] ?? 0) > 0 ? 'border-brand bg-tint' : 'border-line'">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="flex flex-wrap items-center gap-2 font-semibold">{{ t.name }}
                    <span v-if="t.groupSize > 1" class="inline-flex items-center gap-1 rounded-full bg-night px-2 py-0.5 text-xs font-semibold text-white"><Users class="h-3 w-3" aria-hidden /> {{ admitsLabel(t.groupSize) }}</span>
                  </p>
                  <p class="text-sm text-mute">{{ t.description }}</p>
                  <p v-if="t.remaining > 0 && t.remaining <= 20" class="mt-1 text-xs font-semibold text-warn">Only {{ t.remaining }} left</p>
                </div>
                <div class="shrink-0 text-right">
                  <p class="tabular font-display text-lg font-bold">{{ naira(t.price) }}</p>
                  <p v-if="t.groupSize > 1 && t.price > 0" class="tabular text-xs text-mute">{{ naira(Math.round(t.price / t.groupSize)) }} each</p>
                </div>
              </div>
              <div class="mt-3 flex items-center justify-between gap-3">
                <ul class="flex flex-wrap gap-1.5"><li v-for="p in t.perks" :key="p" class="rounded-full bg-surface px-2 py-0.5 text-xs text-mute ring-1 ring-line">{{ p }}</li></ul>
                <p v-if="t.remaining === 0" class="shrink-0 text-sm font-semibold text-bad">Sold out</p>
                <div v-else class="flex shrink-0 items-center gap-2">
                  <button type="button" class="grid h-9 w-9 place-items-center rounded-full bg-tint hover:bg-tint-2 disabled:opacity-40" :disabled="!((qty[t.id] ?? 0) > 0)" :aria-label="`Remove one ${t.name} ticket`" @click="step(t.id, -1, t.maxPerOrder, t.remaining)"><Minus class="h-4 w-4" aria-hidden /></button>
                  <span class="tabular w-5 text-center font-semibold" aria-live="polite">{{ qty[t.id] ?? 0 }}</span>
                  <button type="button" class="grid h-9 w-9 place-items-center rounded-full bg-brand text-on-brand hover:bg-brand-deep disabled:opacity-40" :disabled="(qty[t.id] ?? 0) >= Math.min(t.maxPerOrder, t.remaining)" :aria-label="`Add one ${t.name} ticket`" @click="step(t.id, 1, t.maxPerOrder, t.remaining)"><Plus class="h-4 w-4" aria-hidden /></button>
                </div>
              </div>
            </li>
          </ul>
          <div v-if="bookable" class="mt-5 border-t border-line pt-5">
            <div class="flex items-baseline justify-between"><span class="text-mute">{{ count }} {{ count === 1 ? 'ticket' : 'tickets' }} · {{ people }} {{ people === 1 ? 'person' : 'people' }}</span><span class="tabular font-display text-2xl font-extrabold">{{ count ? naira(total) : '₦0' }}</span></div>
            <p v-if="people > 1" class="mt-2 flex items-start gap-2 rounded-2xl bg-tint p-3 text-xs text-mute"><Users class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> At checkout you'll add the full name and email of everyone attending. Each person gets their own ticket.</p>
            <UiAppButton size="lg" block class="mt-4" :disabled="count === 0" @click="checkout">{{ count ? 'Continue to checkout' : 'Select tickets' }}</UiAppButton>
            <p class="mt-3 flex items-center justify-center gap-1.5 text-xs text-mute"><Clock class="h-3.5 w-3.5" aria-hidden /> Price and availability confirmed at checkout</p>
          </div>
        </div>
      </aside>
    </div>

    <section v-if="similar.length" class="mt-20" aria-labelledby="sim-h">
      <h2 id="sim-h" class="font-display text-3xl font-extrabold">You might also like</h2>
      <div class="mt-6 grid gap-6 md:grid-cols-3"><EventCard v-for="e in similar" :key="e.id" :event="e" /></div>
    </section>
  </div>
</template>
