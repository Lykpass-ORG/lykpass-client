<script setup lang="ts">
import { Heart, BadgeCheck, Calendar, SquareParking, Clock, MapPin, Minus, Plus, Radio, RotateCcw, Users, ArrowLeft } from 'lucide-vue-next'
import { events, getEvent } from '~/data/events'
import { admitsLabel } from '~/data/tierPresets'
import { bookingBlock, bookingBlockKind, isPublic } from '~/composables/useEventOps'

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const slug = String(route.params.slug)
// Not in the catalogue read at start (published a moment ago, or past its first pages): ask the API for it.
if (!getEvent(slug)) {
  const ev = useEvents()
  const { data } = await useAsyncData(`event:${slug}`, () => ev.fetchEvent(slug))
  if (data.value) ev.keep(data.value)
}
const event = computed(() => getEvent(String(route.params.slug)))
const cur = computed(() => event.value?.currency ?? 'NGN')
// A missing or unlisted event answers 404 so search engines drop the URL.
if (import.meta.server && (!event.value || !isPublic(event.value))) setResponseStatus(useRequestEvent()!, 404)
const abs = useAbsoluteUrl()
usePageSeo(() => {
  const e = event.value
  if (!e || !isPublic(e)) return { title: t('seo.event.notFoundTitle'), description: t('seo.event.notFoundDescription') }
  const url = abs(localePath(`/events/${e.slug}`))
  const date = fmtDate(e.startsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const place = e.format === 'online' ? t('seo.event.online') : `${e.venue}, ${e.city}`
  const from = priceFrom(e.tiers)
  const price = from === null ? t('seo.event.soldOut') : from === 0 ? t('common.free') : t('seo.event.from', { price: fmtNaira(from, e.currency) })
  const physical = { '@type': 'Place', name: e.venue, address: { '@type': 'PostalAddress', streetAddress: e.address, addressLocality: e.city, addressCountry: e.country } }
  const virtual = { '@type': 'VirtualLocation', url }
  return {
    title: t('seo.event.title', { title: e.title, date }),
    // The date starts a sentence in the description; capitalise it (French and Spanish weekdays are lowercase).
    description: t('seo.event.description', { summary: e.summary, date: date.charAt(0).toLocaleUpperCase() + date.slice(1), place, price }).slice(0, 300),
    image: e.image,
    imageAlt: e.title,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: e.title,
        description: e.description,
        startDate: e.startsAt,
        endDate: e.endsAt,
        url,
        image: [abs(e.image)],
        eventStatus: `https://schema.org/${e.status === 'cancelled' ? 'EventCancelled' : 'EventScheduled'}`,
        eventAttendanceMode: `https://schema.org/${{ 'in-person': 'OfflineEventAttendanceMode', online: 'OnlineEventAttendanceMode', hybrid: 'MixedEventAttendanceMode' }[e.format]}`,
        location: e.format === 'online' ? virtual : e.format === 'hybrid' ? [physical, virtual] : physical,
        organizer: { '@type': 'Organization', name: e.organizer.name },
        isAccessibleForFree: e.tiers.every((x) => x.price === 0),
        typicalAgeRange: /18\+/.test(e.ageGuidance) ? '18-' : undefined,
        offers: e.tiers.map((x) => ({
          '@type': 'Offer',
          name: x.name,
          price: x.price,
          priceCurrency: 'NGN',
          availability: `https://schema.org/${x.remaining > 0 && !e.salesPaused ? 'InStock' : 'SoldOut'}`,
          url,
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: t('seo.crumbs.home'), item: abs(localePath('/')) },
          { '@type': 'ListItem', position: 2, name: t('seo.crumbs.events'), item: abs(localePath('/events')) },
          { '@type': 'ListItem', position: 3, name: e.title, item: url },
        ],
      },
    ],
  }
})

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
  navigateTo(localePath('/checkout'))
}
const savedList = useSaved()
const toggleSaved = useToggleSaved()
const isSaved = computed(() => !!event.value && savedList.value.includes(event.value.slug))
const block = computed(() => (event.value ? bookingBlock(event.value) : null))
const bookable = computed(() => !block.value)
const blockKind = computed(() => (event.value ? bookingBlockKind(event.value) : null))
// What a visitor needs before anything else: can I still go, and from how much. Shown on the photo and, on phones, in a bar
// that stays at the bottom until the ticket panel itself (or the footer) is on screen.
const from = computed(() => (event.value ? priceFrom(event.value.tiers) : null))
const shownStatus = computed(() => (blockKind.value === 'ended' && event.value!.status === 'scheduled' ? 'ended' : event.value!.status))
const panel = ref<HTMLElement | null>(null)
const barOff = ref(true)
onMounted(() => {
  const seen = new Set<Element>()
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)
    barOff.value = seen.size > 0
  }, { rootMargin: '-64px 0px 0px 0px' })
  watch(panel, (el, _old, stop) => { if (el) io.observe(el); stop(() => { if (el) io.unobserve(el); seen.clear() }) }, { immediate: true })
  const foot = document.querySelector('footer')
  if (foot) io.observe(foot)
  barOff.value = false
  onBeforeUnmount(() => io.disconnect())
})
const toPanel = () => panel.value?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
const similar = computed(() => events.filter((e) => isPublic(e) && e.id !== event.value!.id && (e.category === event.value!.category || e.city === event.value!.city)).slice(0, 3))
</script>

<template>
  <div v-if="!event || !isPublic(event)" class="mx-auto max-w-md px-5 pt-20 text-center"><BrandBoris :size="72" class="mx-auto" /><h1 class="mt-4 font-display text-3xl font-semibold">{{ t('event.notFound.title') }}</h1><p class="mt-2 text-mute">{{ t('event.notFound.body') }}</p><UiAppButton :to="localePath('/events')" class="mt-6">{{ t('event.notFound.cta') }}</UiAppButton></div>
  <div v-else class="mx-auto max-w-[78rem] px-5 pt-8 sm:px-8">
    <NuxtLink :to="localePath('/events')" class="inline-flex items-center gap-2 text-sm text-mute transition-colors duration-150 hover:text-ink"><ArrowLeft class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ t('event.allEvents') }}</NuxtLink>
    <!-- The picture stands on its own; the title sits under it beside the date stub, like the face of a ticket. -->
    <div class="relative mt-4 overflow-hidden rounded-card bg-tint">
      <img :src="event.image" :alt="event.title" class="aspect-[4/3] max-h-[24rem] w-full object-cover sm:aspect-[21/8]" :class="blockKind === 'ended' || blockKind === 'cancelled' ? 'grayscale' : ''" />
      <!-- The answer to "can I still go?" is printed on the picture, so nobody has to scroll for it. -->
      <p v-if="blockKind" class="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] -rotate-3 rounded-tag border-2 border-current bg-paper px-3 py-1.5 font-display text-3xl font-semibold leading-none shadow-[0_0_0_2px_var(--paper),0_0_0_3px_currentColor] [overflow-wrap:anywhere] sm:text-4xl" :class="blockKind === 'cancelled' ? 'text-bad' : 'text-ink'">{{ t(`event.closed.stamp.${blockKind}`) }}</p>
      <p v-else class="absolute bottom-4 left-4 rounded-tag bg-paper px-3 py-2 text-ink">
        <span class="meta block">{{ from === null ? t('event.tickets.title') : t('event.bar.onSale') }}</span>
        <span class="tabular block font-display text-2xl font-semibold leading-none">{{ from === null ? t('site.card.soldOut') : from === 0 ? t('common.free') : `${t('site.card.from')} ${naira(from, cur)}` }}</span>
      </p>
      <button v-if="event" type="button" class="absolute right-4 top-4 inline-flex min-h-11 items-center gap-2 rounded-ctl bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-transform duration-150 ease-expo active:scale-[0.98]" :aria-pressed="isSaved" @click="toggleSaved(event.slug)"><Heart class="h-[1.125rem] w-[1.125rem]" :stroke-width="1.5" :class="isSaved ? 'fill-brand text-brand' : ''" aria-hidden /> {{ isSaved ? t('event.saved') : t('common.save') }}</button>
    </div>
    <header class="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
      <p class="flex items-baseline gap-3 sm:flex-col sm:items-center sm:gap-0 sm:border-r sm:border-dashed sm:border-line sm:pr-8 sm:text-center">
        <span class="meta sm:order-1">{{ fmtDate(event.startsAt, { weekday: 'short' }) }}</span>
        <span class="stub-day text-6xl text-ink sm:order-2 sm:mt-1 sm:text-[5.5rem]">{{ fmtDate(event.startsAt, { day: '2-digit' }) }}</span>
        <span class="text-lg font-medium text-brand-ink sm:order-3 sm:mt-1">{{ fmtDate(event.startsAt, { month: 'short' }) }}</span>
      </p>
      <div class="min-w-0">
        <div class="mb-3 flex flex-wrap gap-2">
          <UiStatusBadge :status="shownStatus" />
          <span class="rounded-tag bg-tint px-2 py-1 text-xs font-medium text-ink-2">{{ categoryLabel(event.category) }}</span>
          <span v-if="event.format !== 'in-person'" class="inline-flex items-center gap-1 rounded-tag bg-night px-2 py-1 text-xs font-medium text-white"><Radio class="h-3 w-3" :stroke-width="1.5" aria-hidden /> {{ formatLabel(event.format) }}</span>
        </div>
        <h1 class="font-display text-5xl font-semibold leading-[0.95] sm:text-7xl">{{ event.title }}</h1>
        <p class="mt-3 max-w-2xl text-lg text-mute">{{ event.summary }}</p>
      </div>
    </header>

    <div class="mt-10 grid gap-10 lg:grid-cols-[1fr_24rem]">
      <div class="space-y-10">
        <ul class="grid border-t-2 border-ink sm:grid-cols-2 sm:gap-x-8" :aria-label="t('event.details.label')">
          <li class="flex gap-3 border-b border-line py-4"><Calendar class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div><p class="font-medium">{{ fmtDate(event.startsAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }}</p><p class="text-sm text-mute">{{ t('event.details.time', { start: fmtTime(event.startsAt), end: fmtTime(event.endsAt) }) }}</p></div></li>
          <li class="flex gap-3 border-b border-line py-4"><MapPin class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div><p class="font-medium">{{ event.venue }}</p><p class="text-sm text-mute">{{ [event.address, event.city].filter(Boolean).join(', ') }}</p></div></li>
          <li class="flex gap-3 border-b border-line py-4"><Users class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div><p class="font-medium">{{ t('event.details.age') }}</p><p class="text-sm text-mute">{{ event.ageGuidance }}</p></div></li>
          <li class="flex gap-3 border-b border-line py-4"><SquareParking class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div><p class="font-medium">{{ event.parking ? t('event.details.parking') : t('event.details.noParking') }}</p><p class="text-sm text-mute">{{ t('event.details.byOrganizer') }}</p></div></li>
        </ul>

        <section aria-labelledby="about-h">
          <h2 id="about-h" class="font-display text-3xl font-semibold">{{ t('event.about') }}</h2>
          <p class="mt-3 max-w-prose leading-relaxed text-ink-2">{{ event.description }}</p>
          <ul class="mt-4 flex flex-wrap gap-2"><li v-for="t in event.tags" :key="t" class="rounded-tag bg-tint px-2 py-1 text-sm text-ink-2">{{ t }}</li></ul>
        </section>

        <section v-if="event.stream" aria-labelledby="live-h" class="on-ink rounded-card bg-night p-6 text-white">
          <h2 id="live-h" class="flex items-center gap-2 font-display text-2xl font-semibold"><Radio class="h-5 w-5 text-brand" :stroke-width="1.5" aria-hidden /> {{ t('event.live.title') }}</h2>
          <p class="mt-2 text-mute-on-ink">{{ t('event.live.body', event.stream.joinOpensMinutesBefore) }}<template v-if="event.stream.replayDays"> {{ t('event.live.replay', event.stream.replayDays) }}</template></p>
        </section>

        <section aria-labelledby="policy-h">
          <h2 id="policy-h" class="font-display text-3xl font-semibold">{{ t('event.refundPolicy') }}</h2>
          <p class="mt-3 flex max-w-prose gap-3 text-ink-2"><RotateCcw class="mt-1 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /> {{ event.refundPolicy }}</p>
        </section>

        <EventQa :event="event" />

        <section class="flex items-center gap-4 border-t border-line pt-6" :aria-label="t('event.organizer.label')">
          <UiOrgMark :src="event.organizer.logo" :name="event.organizer.name" class="h-12 w-12 rounded-full font-display text-2xl" />
          <div>
            <p class="flex items-center gap-1.5 font-medium">{{ event.organizer.name }} <BadgeCheck v-if="event.organizer.verified" class="h-4 w-4 text-ok" :aria-label="t('event.organizer.verified')" /></p>
            <p class="text-sm text-mute">{{ t('event.organizer.events', event.organizer.events) }}</p>
          </div>
        </section>
      </div>

      <aside ref="panel" class="scroll-mt-24 lg:sticky lg:top-24 lg:self-start" aria-labelledby="tix-h">
        <!-- Not bookable: the panel is a spent ticket. A rubber stamp says why, the prices stay as a record, and the stub says where to go next. -->
        <div v-if="!bookable && blockKind" class="relative rounded-card bg-tint ring-1 ring-line">
          <div class="px-5 pb-6 pt-5">
            <h2 id="tix-h" class="font-sans text-sm font-medium text-mute">{{ t('event.tickets.title') }}</h2>
            <p class="mt-5 inline-block max-w-full -rotate-3 rounded-tag border-2 border-current px-3 py-1.5 font-display text-4xl font-semibold leading-none opacity-80 shadow-[0_0_0_2px_var(--tint),0_0_0_3px_currentColor] [overflow-wrap:anywhere]" :class="blockKind === 'cancelled' ? 'text-bad' : 'text-ink'">{{ t(`event.closed.stamp.${blockKind}`) }}</p>
            <p class="mt-6 text-ink-2">{{ block }}</p>
            <p v-if="blockKind === 'ended'" class="meta mt-1">{{ t('event.closed.endedOn', { date: fmtDate(event.endsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }) }}</p>
          </div>
          <template v-if="blockKind !== 'unavailable'">
            <p class="meta px-5 pb-2">{{ t('event.closed.prices') }}</p>
            <ul>
              <li v-for="t in event.tiers" :key="t.id" class="flex items-baseline justify-between gap-4 border-t border-line px-5 py-3 text-sm text-mute">
                <span class="min-w-0 [overflow-wrap:anywhere]">{{ t.name }}</span><span class="tabular shrink-0" :class="blockKind === 'paused' ? '' : 'line-through decoration-ink/30'">{{ naira(t.price, cur) }}</span>
              </li>
            </ul>
          </template>
          <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
          <div class="p-5">
            <p class="text-sm text-mute">{{ t('event.closed.haveTicket') }} <NuxtLink :to="localePath('/tickets')" class="font-medium text-ink underline underline-offset-4 hover:text-brand-ink">{{ t('site.nav.tickets') }}</NuxtLink></p>
            <UiAppButton variant="outline" block class="mt-4" :to="localePath('/events')">{{ t('event.closed.next') }}</UiAppButton>
          </div>
        </div>
        <div v-else class="relative rounded-card bg-surface shadow-soft ring-1 ring-line">
          <h2 id="tix-h" class="px-5 pt-5 font-display text-3xl font-semibold">{{ t('event.tickets.title') }}</h2>
          <ul class="mt-3">
            <li v-for="t in event.tiers" :key="t.id" class="border-t border-line px-5 py-4 transition-[background-color,box-shadow] duration-150" :class="(qty[t.id] ?? 0) > 0 ? 'bg-tint shadow-[inset_3px_0_0_var(--brand)]' : ''">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="flex flex-wrap items-center gap-2 font-medium">{{ t.name }}
                    <span v-if="t.groupSize > 1" class="inline-flex items-center gap-1 rounded-tag bg-night px-2 py-0.5 text-xs font-medium text-white"><Users class="h-3 w-3" :stroke-width="1.5" aria-hidden /> {{ admitsLabel(t.groupSize) }}</span>
                  </p>
                  <p class="text-sm text-mute">{{ t.description }}</p>
                  <p v-if="t.remaining > 0 && t.remaining <= 20" class="mt-1 text-xs font-medium text-warn">{{ $t('event.tickets.onlyLeft', t.remaining) }}</p>
                </div>
                <div class="shrink-0 text-right">
                  <p class="tabular font-display text-2xl font-semibold leading-none">{{ naira(t.price, cur) }}</p>
                  <p v-if="t.groupSize > 1 && t.price > 0" class="tabular mt-1 text-xs text-mute">{{ $t('event.tickets.each', { price: naira(Math.round(t.price / t.groupSize), cur) }) }}</p>
                </div>
              </div>
              <div class="mt-3 flex items-end justify-between gap-3">
                <ul class="flex flex-wrap gap-x-3 gap-y-1"><li v-for="p in t.perks" :key="p" class="text-xs text-mute">{{ p }}</li></ul>
                <p v-if="t.remaining === 0" class="shrink-0 text-sm font-medium text-bad">{{ $t('site.card.soldOut') }}</p>
                <div v-else class="flex shrink-0 items-center gap-1 rounded-ctl ring-1 ring-line">
                  <button type="button" class="grid h-9 w-9 place-items-center rounded-ctl text-ink transition-colors duration-150 hover:bg-tint-2 disabled:opacity-35" :disabled="!((qty[t.id] ?? 0) > 0)" :aria-label="$t('event.tickets.removeOne', { name: t.name })" @click="step(t.id, -1, t.maxPerOrder, t.remaining)"><Minus class="h-4 w-4" :stroke-width="1.5" aria-hidden /></button>
                  <span class="tabular w-5 text-center font-medium" aria-live="polite">{{ qty[t.id] ?? 0 }}</span>
                  <button type="button" class="grid h-9 w-9 place-items-center rounded-ctl text-ink transition-colors duration-150 hover:bg-tint-2 disabled:opacity-35" :disabled="(qty[t.id] ?? 0) >= Math.min(t.maxPerOrder, t.remaining)" :aria-label="$t('event.tickets.addOne', { name: t.name })" @click="step(t.id, 1, t.maxPerOrder, t.remaining)"><Plus class="h-4 w-4" :stroke-width="1.5" aria-hidden /></button>
                </div>
              </div>
            </li>
          </ul>
          <template v-if="event">
            <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
            <div class="p-5">
              <div class="flex items-baseline justify-between gap-3"><span class="text-sm text-mute">{{ t('event.tickets.count', count) }}, {{ t('event.tickets.people', people) }}</span><span class="tabular font-display text-4xl font-semibold leading-none">{{ count ? naira(total, cur) : fmtNaira(0, cur) }}</span></div>
              <p v-if="people > 1" class="mt-3 flex items-start gap-2 text-xs text-mute"><Users class="mt-0.5 h-3.5 w-3.5 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('event.tickets.groupNote') }}</p>
              <UiAppButton size="lg" block class="mt-4" :disabled="count === 0" @click="checkout">{{ count ? t('event.tickets.checkout') : t('event.tickets.select') }}</UiAppButton>
              <p class="mt-3 flex items-center justify-center gap-1.5 text-xs text-mute"><Clock class="h-3.5 w-3.5" :stroke-width="1.5" aria-hidden /> {{ t('event.tickets.confirmed') }}</p>
            </div>
          </template>
        </div>
      </aside>
    </div>

    <section v-if="similar.length" class="mt-24 border-t-2 border-ink pt-4" aria-labelledby="sim-h">
      <h2 id="sim-h" class="font-display text-4xl font-semibold sm:text-5xl">{{ t('event.similar') }}</h2>
      <div class="mt-6 grid gap-6 md:grid-cols-3"><EventCard v-for="e in similar" :key="e.id" :event="e" /></div>
    </section>
    <!-- Phones: the ticket's stub rides along at the bottom of the screen. -->
    <div class="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-dashed border-line bg-paper/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-300 ease-expo motion-reduce:transition-none lg:hidden"
      :class="barOff ? 'translate-y-full' : ''" :inert="barOff" :aria-label="t('event.tickets.title')" role="region">
      <div v-if="blockKind" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="shrink-0"><span class="block font-display text-2xl font-semibold leading-none" :class="blockKind === 'cancelled' ? 'text-bad' : 'text-ink'">{{ t(`event.closed.stamp.${blockKind}`) }}</span><span v-if="blockKind === 'ended'" class="meta mt-1 block truncate">{{ fmtDate(event.endsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }}</span></p>
        <UiAppButton variant="outline" class="grow sm:grow-0" :to="localePath('/events')">{{ t('event.closed.next') }}</UiAppButton>
      </div>
      <div v-else class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="shrink-0">
          <span class="meta block">{{ count ? t('event.tickets.count', count) : from === null ? t('event.tickets.title') : t('event.bar.onSale') }}</span>
          <span class="tabular block font-display text-2xl font-semibold leading-none">{{ count ? naira(total, cur) : from === null ? t('site.card.soldOut') : from === 0 ? t('common.free') : `${t('site.card.from')} ${naira(from, cur)}` }}</span>
        </p>
        <UiAppButton v-if="count" class="grow sm:grow-0" @click="checkout">{{ t('event.tickets.checkout') }}</UiAppButton>
        <UiAppButton v-else-if="from !== null" class="grow sm:grow-0" @click="toPanel">{{ t('event.bar.get') }}</UiAppButton>
      </div>
    </div>
  </div>
</template>
