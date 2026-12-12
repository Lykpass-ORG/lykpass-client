<script setup lang="ts">
import { ArrowLeft, BadgeCheck, Calendar, CalendarX2, ChevronRight, Clock, EyeOff, Globe, Heart, Languages, MapPin, Minus, Plus, Radio, RefreshCw, RotateCcw, SquareParking, Users } from 'lucide-vue-next'
import { getEvent, removeEvent } from '~/data/events'
import { admitsLabel } from '~/data/tierPresets'
import { bookingBlock, bookingBlockKind, isPublic } from '~/composables/useEventOps'
import type { TicketTier } from '~/types'
import type { ApiEvent } from '~/utils/api'

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const slug = String(route.params.slug)
const ev = useEvents()
const toast = useToast()
/*
 * The event, with its texts in the page's language (the API translates what the organizer wrote). It is this
 * page's own copy, one per language, so a language switch reads it again and one visitor's language is never
 * shown to another. The server takes it from the catalogue it read for this request when it is there; an
 * unlisted event, a brand-new one or one past the catalogue's first pages is asked for by its link.
 */
const seed = useState<ApiEvent[] | null>('event-catalogue', () => null)
const fromPayload = import.meta.client && useNuxtApp().isHydrating
const load = await useAsyncData(`event:${slug}:${locale.value}`, async () => (import.meta.server ? seed.value?.find((a) => a.slug === slug) : undefined) ?? await ev.fetchEvent(slug), { watch: [locale] })

/* "Show original": the texts as the organizer wrote them, read once when asked for. */
const original = ref<ApiEvent | null>(null)
const showOriginal = ref(false)
const switching = ref(false)
watch(locale, () => { showOriginal.value = false })
const toggleOriginal = async () => {
  if (showOriginal.value) { showOriginal.value = false; return }
  if (!original.value) {
    switching.value = true
    try { original.value = await ev.fetchEvent(slug, true) } catch { /* said below */ } finally { switching.value = false }
    if (!original.value) { toast.push(t('event.translation.failed'), { tone: 'bad' }); return }
  }
  showOriginal.value = true
}

const event = computed(() => {
  const a = (showOriginal.value && original.value) || load.data.value
  if (!a) return undefined
  const e = toLykEvent(a)
  // An organizer's moderation notes live on this device, on the catalogue's copy.
  const local = import.meta.client ? getEvent(slug) : undefined
  if (local?.moderation) e.moderation = local.moderation
  return isPublic(e) ? e : undefined
})
/** Set when the texts on screen were translated by machine, or are the original of such a translation. */
const translation = computed(() => {
  const a = load.data.value
  if (!event.value || !a?.translated) return null
  let language = ''
  try { language = a.language ? new Intl.DisplayNames([intlLocale()], { type: 'language' }).of(a.language) ?? '' : '' } catch { /* an unknown code: say it without the language */ }
  const shown = showOriginal.value
  return {
    note: language ? t(shown ? 'event.translation.original' : 'event.translation.note', { language }) : t(shown ? 'event.translation.originalAny' : 'event.translation.noteAny'),
    action: t(shown ? 'event.translation.showTranslation' : 'event.translation.showOriginal'),
    /** The language of the organizer's own words, for screen readers, while they are on screen. */
    lang: shown ? a.language ?? undefined : undefined,
  }
})
// The rest of the site (checkout, tickets, support) reads the catalogue: keep its copy in step, always the translated one.
if (import.meta.client) watch(() => load.data.value, (a) => { if (a) ev.keep(a, getEvent(slug)) }, { immediate: true })

/** The API couldn't be reached: not the same as "no such event", so the page offers to try again. */
const failed = computed(() => !event.value && !!load.error.value)
const retrying = ref(false)
const retry = async () => {
  retrying.value = true
  try { await load.refresh() } finally { retrying.value = false }
}
// A missing event answers 404 so search engines drop the URL; an API failure answers 503 so they come back.
if (import.meta.server && !event.value) setResponseStatus(useRequestEvent()!, failed.value ? 503 : 404)
// The server's copy may be from a catalogue read a little earlier: read the event again so prices, stock and sale dates are today's.
onMounted(() => {
  if (!fromPayload) return
  const asked = locale.value
  void ev.fetchEvent(slug).then((a) => {
    if (asked !== locale.value) return
    const had = event.value
    load.data.value = a
    if (!a && had) removeEvent(had.id)
  }).catch(() => { /* the copy we have stays */ })
})

const cur = computed(() => event.value?.currency ?? 'NGN')
const zone = computed(() => event.value?.timezone)
const offer = computed(() => (event.value ? eventOffer(event.value) : null))
const priceText = computed(() => {
  const o = offer.value
  if (!o || o.from === null) return t(o?.state === 'sold-out' ? 'site.card.soldOut' : 'site.card.salesEnded')
  return o.from === 0 ? t('common.free') : `${t('site.card.from')} ${fmtNaira(o.from, cur.value)}`
})
const hasVenue = computed(() => !!event.value && !!fullAddress(event.value))
const abs = useAbsoluteUrl()
const url = computed(() => abs(localePath(`/events/${slug}`)))
const organizerPath = computed(() => localePath(`/organizers/${event.value?.organizer.id}`))

/** What one ticket costs the buyer: its price plus LykPass's service fee (VAT included). Shown everywhere, so the price seen is the price paid. Declared before the page's SEO, which reads it at once in the browser. */
const allIn = (x: TicketTier) => x.price + (x.fee ?? 0)

usePageSeo(() => {
  const e = event.value
  if (!e) return { title: t('seo.event.notFoundTitle'), description: t('seo.event.notFoundDescription') }
  const off = e.status === 'cancelled'
  const date = fmtDate(e.startsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, e.timezone)
  const o = eventOffer(e)
  const price = o.from === null ? t('seo.event.soldOut') : o.from === 0 ? t('common.free') : t('seo.event.from', { price: fmtNaira(o.from, e.currency) })
  const physical = { '@type': 'Place', name: e.venue || e.city, address: { '@type': 'PostalAddress', streetAddress: e.address || undefined, addressLocality: e.city || undefined, addressCountry: e.country } }
  const virtual = { '@type': 'VirtualLocation', url: url.value }
  const availability = (x: TicketTier) => ({ 'on-sale': off ? 'Discontinued' : e.salesPaused ? 'OutOfStock' : 'InStock', scheduled: 'PreOrder', 'sold-out': 'SoldOut', ended: 'Discontinued' })[tierState(x)]
  return {
    title: t(off ? 'seo.event.cancelledTitle' : 'seo.event.title', { title: e.title, date }),
    // The date starts a sentence in the description; capitalise it (French and Spanish weekdays are lowercase).
    description: off ? t('seo.event.cancelledDescription', { title: e.title, date }) : t('seo.event.description', { summary: e.summary, date: date.charAt(0).toLocaleUpperCase() + date.slice(1), place: placeLabel(e) || t('seo.event.online'), price }).slice(0, 300),
    image: e.image,
    imageAlt: e.title,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: e.title,
        description: e.description || e.summary,
        startDate: e.startsAt,
        endDate: e.endsAt,
        url: url.value,
        image: [abs(e.image)],
        eventStatus: `https://schema.org/${e.status === 'cancelled' ? 'EventCancelled' : 'EventScheduled'}`,
        eventAttendanceMode: `https://schema.org/${{ 'in-person': 'OfflineEventAttendanceMode', online: 'OnlineEventAttendanceMode', hybrid: 'MixedEventAttendanceMode' }[e.format]}`,
        location: e.format === 'online' || !fullAddress(e) ? virtual : e.format === 'hybrid' ? [physical, virtual] : physical,
        organizer: { '@type': 'Organization', name: e.organizer.name, url: abs(organizerPath.value) },
        performer: e.lineup.length ? e.lineup.map((p) => ({ '@type': 'PerformingGroup', name: p.name })) : undefined,
        isAccessibleForFree: e.tiers.every((x) => x.price === 0),
        typicalAgeRange: /18\+/.test(e.ageGuidance) ? '18-' : undefined,
        offers: e.tiers.filter((x) => !x.hidden).map((x) => ({
          '@type': 'Offer',
          name: x.name,
          price: allIn(x),
          priceCurrency: e.currency,
          availability: `https://schema.org/${availability(x)}`,
          validFrom: x.salesStartsAt ?? e.publishedAt ?? undefined,
          url: url.value,
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: t('seo.crumbs.home'), item: abs(localePath('/')) },
          { '@type': 'ListItem', position: 2, name: t('seo.crumbs.events'), item: abs(localePath('/events')) },
          { '@type': 'ListItem', position: 3, name: e.title, item: url.value },
        ],
      },
    ],
  }
})
// An unlisted event is for people with the link: search engines are asked to leave it out.
useHead(() => (event.value?.visibility === 'unlisted' ? { meta: [{ name: 'robots', content: 'noindex, nofollow' }] } : {}))

/* When: in the event's own zone, and in the visitor's when theirs is a different hour. */
const longDay: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
const myZone = ref<string | null>(null)
onMounted(() => { myZone.value = browserTimeZone() })
const yourTime = computed(() => {
  const e = event.value
  if (!e || !myZone.value || zoneOffsetMinutes(e.startsAt, myZone.value) === zoneOffsetMinutes(e.startsAt, e.timezone)) return ''
  return fmtEventWhen({ startsAt: e.startsAt, endsAt: e.endsAt, timezone: myZone.value })
})
/** A moment in the event's zone, for sale dates: "Fri, 4 Dec, 9:00am WAT". */
const moment = (iso: string) => `${fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short' }, zone.value)}, ${fmtTime(iso, zone.value)} ${zoneLabel(zone.value, iso)}`
/** The programme's "19:30", written as the reader's language writes a clock time. */
const clock = (hhmm: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm); return m ? fmtTime(Date.UTC(2000, 0, 1, Number(m[1]), Number(m[2])), 'UTC') : hhmm }

/* Tickets. */
const cart = useCart()
const qty = reactive<Record<string, number>>({})
const rows = computed(() => (event.value?.tiers ?? []).filter((x) => !x.hidden).map((tier) => ({ tier, state: tierState(tier), min: Math.max(1, tier.minPerOrder), max: Math.min(tier.maxPerOrder, tier.remaining) })))
// The first ticket of a tier with a minimum adds the minimum; going below it takes them all off.
const step = (r: { tier: TicketTier; min: number; max: number }, d: 1 | -1) => {
  const next = (qty[r.tier.id] ?? 0) + d
  qty[r.tier.id] = next < r.min ? (d > 0 ? Math.min(r.min, r.max) : 0) : Math.min(r.max, next)
}
const lines = computed(() => rows.value.filter((r) => r.state === 'on-sale' && (qty[r.tier.id] ?? 0) > 0).map((r) => ({ tier: r.tier, qty: qty[r.tier.id]! })))
const total = computed(() => lines.value.reduce((s, l) => s + allIn(l.tier) * l.qty, 0))
const count = computed(() => lines.value.reduce((s, l) => s + l.qty, 0))
const people = computed(() => lines.value.reduce((s, l) => s + l.qty * l.tier.groupSize, 0))
const checkout = () => {
  cart.value = { slug, lines: lines.value.map((l) => ({ tierId: l.tier.id, qty: l.qty })) }
  navigateTo(localePath('/checkout'))
}
const block = computed(() => (event.value ? bookingBlock(event.value) : null))
const blockKind = computed(() => (event.value ? bookingBlockKind(event.value) : null))
/** Called off: what it means for someone with a ticket, said before anything else on the page. */
const off = computed(() => {
  const e = event.value
  if (!e || blockKind.value !== 'cancelled') return null
  const paid = e.tiers.some((x) => x.price > 0)
  const date = e.cancelledAt ? fmtDate(e.cancelledAt, { day: 'numeric', month: 'long', year: 'numeric' }, e.timezone) : ''
  return { title: date ? t('event.off.titleOn', { date }) : t('event.off.title'), body: t(paid ? 'event.off.paid' : 'event.off.free'), timing: paid ? t('event.off.timing') : '' }
})
const shown = computed(() => (event.value ? shownStatus(event.value) : 'scheduled'))
const nextSale = computed(() => rows.value.filter((r) => r.state === 'scheduled' && r.tier.salesStartsAt).map((r) => r.tier.salesStartsAt!).sort()[0])
/** Why nothing can be picked, when the event itself is open: the summary button and the phone's bar say it. */
const idle = computed(() => (offer.value?.state === 'sold-out' ? t('site.card.soldOut') : offer.value?.state === 'sales-ended' ? t('site.card.salesEnded') : offer.value?.state === 'scheduled' ? (nextSale.value ? t('event.tickets.salesStart', { date: moment(nextSale.value) }) : t('event.tickets.soon')) : ''))

const saved = useSavedEvents()
const isSaved = saved.savedState(() => event.value)

// What a visitor needs before anything else: can I still go, and from how much. Shown on the photo and, on phones, in a bar
// that stays at the bottom until the ticket panel itself (or the footer) is on screen.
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

/* More to see, read from the API once the page is up so the event itself is never kept waiting. */
const byOrganizer = useEventFeed('event-organizer', () => (event.value ? `/events?upcoming=true&organizer_id=${event.value.organizer.id}` : null), { limit: 4, clientOnly: true })
const alike = useEventFeed('event-alike', () => (event.value ? `/events?upcoming=true&category=${categoryCode(event.value.category)}` : null), { limit: 7, clientOnly: true })
const more = computed(() => byOrganizer.items.value.filter((e) => e.id !== event.value?.id).slice(0, 3))
const similar = computed(() => alike.items.value.filter((e) => e.id !== event.value?.id && !more.value.some((m) => m.id === e.id)).slice(0, 3))
const h2 = 'font-display text-3xl font-semibold'
</script>

<template>
  <div v-if="failed" class="mx-auto max-w-md px-5 pt-20 text-center" role="alert"><BrandBoris :size="72" class="mx-auto" /><h1 class="mt-4 font-display text-3xl font-semibold">{{ t('event.error.title') }}</h1><p class="mt-2 text-mute">{{ t('event.error.body') }}</p><UiAppButton class="mt-6" :disabled="retrying" @click="retry"><RefreshCw class="h-4 w-4" aria-hidden /> {{ retrying ? t('common.loading') : t('common.retry') }}</UiAppButton></div>
  <div v-else-if="!event" class="mx-auto max-w-md px-5 pt-20 text-center"><BrandBoris :size="72" class="mx-auto" /><h1 class="mt-4 font-display text-3xl font-semibold">{{ t('event.notFound.title') }}</h1><p class="mt-2 text-mute">{{ t('event.notFound.body') }}</p><UiAppButton :to="localePath('/events')" class="mt-6">{{ t('event.notFound.cta') }}</UiAppButton></div>
  <div v-else class="mx-auto max-w-[78rem] px-5 pt-8 sm:px-8">
    <NuxtLink :to="localePath('/events')" class="-my-2 inline-flex min-h-10 items-center gap-2 text-sm text-mute transition-colors duration-150 hover:text-ink"><ArrowLeft class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ t('event.allEvents') }}</NuxtLink>
    <p v-if="event.visibility === 'unlisted'" class="mt-4 flex items-start gap-3 rounded-card bg-info-tint p-3.5 text-sm text-info" role="note"><EyeOff class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('event.unlisted') }}</p>
    <!-- The picture stands on its own; the title sits under it beside the date stub, like the face of a ticket. -->
    <div class="relative mt-4 overflow-hidden rounded-card bg-tint">
      <img :src="event.image" :alt="event.title" width="1260" height="480" fetchpriority="high" class="aspect-[4/3] max-h-[24rem] w-full object-cover sm:aspect-[21/8]" :class="blockKind === 'ended' || blockKind === 'cancelled' ? 'grayscale' : ''" />
      <!-- The answer to "can I still go?" is printed on the picture, so nobody has to scroll for it. -->
      <p v-if="blockKind" class="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] -rotate-3 rounded-tag border-2 border-current bg-paper px-3 py-1.5 font-display text-3xl font-semibold leading-none shadow-[0_0_0_2px_var(--paper),0_0_0_3px_currentColor] [overflow-wrap:anywhere] sm:text-4xl" :class="blockKind === 'cancelled' ? 'text-bad' : 'text-ink'">{{ t(`event.closed.stamp.${blockKind}`) }}</p>
      <p v-else class="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-tag bg-paper px-3 py-2 text-ink">
        <span class="meta block">{{ offer?.state === 'on-sale' ? t('event.bar.onSale') : offer?.state === 'scheduled' ? t('event.tickets.soon') : t('event.tickets.title') }}</span>
        <span class="tabular block font-display text-2xl font-semibold leading-none">{{ priceText }}</span>
      </p>
      <button v-if="!off || isSaved" type="button" class="absolute right-4 top-4 inline-flex min-h-11 max-w-[calc(100%-2rem)] items-center gap-2 rounded-ctl bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-transform duration-150 ease-expo active:scale-[0.98]" :aria-pressed="isSaved" @click="saved.toggle(event)"><Heart class="h-[1.125rem] w-[1.125rem] shrink-0" :stroke-width="1.5" :class="isSaved ? 'fill-brand text-brand' : ''" aria-hidden /> <span class="truncate">{{ isSaved ? t('event.saved') : t('common.save') }}</span></button>
    </div>
    <header class="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
      <p class="flex items-baseline gap-3 sm:flex-col sm:items-center sm:gap-0 sm:border-r sm:border-dashed sm:border-line sm:pr-8 sm:text-center">
        <span class="meta sm:order-1">{{ fmtDate(event.startsAt, { weekday: 'short' }, zone) }}</span>
        <span class="stub-day text-6xl text-ink sm:order-2 sm:mt-1 sm:text-[5.5rem]">{{ fmtDate(event.startsAt, { day: '2-digit' }, zone) }}</span>
        <span class="text-lg font-medium text-brand-ink sm:order-3 sm:mt-1">{{ fmtDate(event.startsAt, { month: 'short' }, zone) }}</span>
      </p>
      <div class="min-w-0">
        <div class="mb-3 flex flex-wrap gap-2">
          <UiStatusBadge :status="shown" />
          <span class="rounded-tag bg-tint px-2 py-1 text-xs font-medium text-ink-2">{{ categoryLabel(event.category) }}</span>
          <span v-if="event.format !== 'in-person'" class="inline-flex items-center gap-1 rounded-tag bg-night px-2 py-1 text-xs font-medium text-white"><Radio class="h-3 w-3" :stroke-width="1.5" aria-hidden /> {{ formatLabel(event.format) }}</span>
        </div>
        <h1 :lang="translation?.lang" class="font-display text-5xl font-semibold leading-[0.95] [overflow-wrap:anywhere] sm:text-7xl">{{ event.title }}</h1>
        <p v-if="event.summary" :lang="translation?.lang" class="mt-3 max-w-2xl text-lg text-mute [overflow-wrap:anywhere]">{{ event.summary }}</p>
        <i18n-t keypath="event.organizer.by" tag="p" class="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-mute" scope="global">
          <template #name><NuxtLink :to="organizerPath" class="inline-flex min-w-0 items-center gap-1.5 font-medium text-ink underline-offset-4 hover:underline"><UiOrgMark :src="event.organizer.logo" :name="event.organizer.name" class="h-6 w-6 rounded-full text-xs" /><span class="truncate">{{ event.organizer.name }}</span><BadgeCheck v-if="event.organizer.verified" class="h-4 w-4 shrink-0 text-ok" :aria-label="t('event.organizer.verified')" /></NuxtLink></template>
        </i18n-t>
        <!-- The organizer wrote this in another language: say so, and offer their own words. -->
        <div v-if="translation" class="mt-3 flex flex-wrap items-center gap-x-3 text-sm text-mute">
          <p class="flex min-w-0 items-start gap-1.5" role="status"><Languages class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> <span class="min-w-0 [overflow-wrap:anywhere]">{{ translation.note }}</span></p>
          <button type="button" class="-mx-1 min-h-11 rounded-ctl px-1 text-left font-medium text-ink underline underline-offset-4 transition-colors duration-150 hover:text-brand-ink disabled:opacity-60" :disabled="switching" :aria-busy="switching" @click="toggleOriginal">{{ switching ? t('common.loading') : translation.action }}</button>
        </div>
      </div>
    </header>

    <!-- Called off: the refund comes by itself, so this is all a ticket holder has to read. -->
    <section v-if="off" class="mt-8 flex flex-col gap-4 rounded-card bg-bad-tint p-5 sm:flex-row sm:items-start sm:p-6" aria-labelledby="off-h">
      <CalendarX2 class="h-6 w-6 shrink-0 text-bad" :stroke-width="1.5" aria-hidden />
      <div class="min-w-0 flex-1">
        <h2 id="off-h" class="font-display text-2xl font-semibold leading-tight text-bad [overflow-wrap:anywhere]">{{ off.title }}</h2>
        <p class="mt-2 max-w-prose text-ink [overflow-wrap:anywhere]">{{ off.body }}</p>
        <p v-if="off.timing" class="mt-2 max-w-prose text-sm text-ink-2">{{ off.timing }}</p>
      </div>
      <UiAppButton variant="outline" class="shrink-0 max-sm:w-full" :to="localePath('/tickets')">{{ t('event.off.find') }}</UiAppButton>
    </section>

    <div class="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div class="min-w-0 space-y-10">
        <ul class="grid border-t-2 border-ink sm:grid-cols-2 sm:gap-x-8" :aria-label="t('event.details.label')">
          <li class="flex gap-3 border-b border-line py-4 sm:col-span-2"><Calendar class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div class="min-w-0">
            <p class="font-medium"><time :datetime="event.startsAt">{{ fmtEventWhen(event, longDay) }}</time></p>
            <p v-if="yourTime" class="text-sm text-mute">{{ t('event.details.yourTime', { when: yourTime }) }}</p>
            <EventAddToCalendar v-if="!blockKind" :event="event" :url="url" />
          </div></li>
          <li class="flex gap-3 border-b border-line py-4 sm:col-span-2"><component :is="hasVenue ? MapPin : Globe" class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div class="min-w-0">
            <template v-if="hasVenue">
              <p class="font-medium [overflow-wrap:anywhere]">{{ event.venue || event.city || event.address }}</p>
              <p v-if="event.venue && (event.address || event.city)" class="text-sm text-mute [overflow-wrap:anywhere]">{{ [event.address, event.city].filter(Boolean).join(', ') }}</p>
              <p v-else-if="event.city && event.address" class="text-sm text-mute [overflow-wrap:anywhere]">{{ event.address }}</p>
              <a :href="mapsUrl(event)" target="_blank" rel="noopener noreferrer" class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('event.details.maps') }} <ChevronRight class="h-4 w-4" :stroke-width="1.5" aria-hidden /></a>
            </template>
            <template v-else><p class="font-medium">{{ t('event.details.online') }}</p><p class="text-sm text-mute">{{ t('event.details.onlineHint') }}</p></template>
          </div></li>
          <li v-if="event.ageGuidance" class="flex gap-3 border-b border-line py-4"><Users class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div class="min-w-0"><p class="font-medium">{{ t('event.details.age') }}</p><p class="text-sm text-mute [overflow-wrap:anywhere]">{{ event.ageGuidance }}</p></div></li>
          <li v-if="hasVenue" class="flex gap-3 border-b border-line py-4"><SquareParking class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><div class="min-w-0"><p class="font-medium">{{ event.parking ? t('event.details.parking') : t('event.details.noParking') }}</p><p class="text-sm text-mute">{{ t('event.details.byOrganizer') }}</p></div></li>
        </ul>

        <section v-if="event.description || event.tags.length" aria-labelledby="about-h">
          <h2 id="about-h" :class="h2">{{ t('event.about') }}</h2>
          <p v-if="event.description" :lang="translation?.lang" class="mt-3 max-w-prose whitespace-pre-line leading-relaxed text-ink-2 [overflow-wrap:anywhere]">{{ event.description }}</p>
          <ul v-if="event.tags.length" class="mt-4 flex flex-wrap gap-2" :aria-label="t('event.tags')"><li v-for="tag in event.tags" :key="tag" class="max-w-full"><NuxtLink :to="localePath({ path: '/events', query: { q: tag } })" class="block truncate rounded-tag bg-tint px-2 py-1 text-sm text-ink-2 transition-colors duration-150 hover:bg-tint-2 hover:text-ink">{{ tag }}</NuxtLink></li></ul>
        </section>

        <section v-if="event.lineup.length" aria-labelledby="lineup-h">
          <h2 id="lineup-h" :class="h2">{{ t('event.lineup') }}</h2>
          <ul class="mt-4 grid grid-cols-2 gap-3 min-[520px]:grid-cols-3 lg:grid-cols-4">
            <li v-for="(p, i) in event.lineup" :key="i" class="flex min-w-0 flex-col items-center rounded-card bg-surface px-3 py-5 text-center ring-1 ring-sep">
              <UiOrgMark :src="p.photoUrl" :name="p.name" class="h-20 w-20 rounded-full font-display text-3xl sm:h-24 sm:w-24" />
              <p class="mt-3 max-w-full font-semibold leading-snug [overflow-wrap:anywhere]">{{ p.name }}</p>
              <p v-if="p.role" class="mt-0.5 max-w-full text-sm text-mute [overflow-wrap:anywhere]">{{ p.role }}</p>
            </li>
          </ul>
        </section>

        <section v-if="event.agenda.length" aria-labelledby="agenda-h">
          <h2 id="agenda-h" :class="h2">{{ t('event.agenda') }}</h2>
          <ol :lang="translation?.lang" class="mt-4 border-t border-line">
            <li v-for="(a, i) in event.agenda" :key="i" class="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 border-b border-line py-3"><p class="meta pt-1">{{ clock(a.time) }}</p><div class="min-w-0"><p class="font-medium [overflow-wrap:anywhere]">{{ a.title }}</p><p v-if="a.description" class="whitespace-pre-line text-sm text-mute [overflow-wrap:anywhere]">{{ a.description }}</p></div></li>
          </ol>
          <p class="meta mt-2">{{ t('event.agendaZone', { zone: zoneLabel(zone, event.startsAt) }) }}</p>
        </section>

        <section v-if="event.stream" aria-labelledby="live-h" class="on-ink rounded-card bg-night p-6 text-white">
          <h2 id="live-h" class="flex items-center gap-2 font-display text-2xl font-semibold"><Radio class="h-5 w-5 shrink-0 text-brand" :stroke-width="1.5" aria-hidden /> {{ t('event.live.title') }}</h2>
          <p class="mt-2 text-mute-on-ink">{{ t('event.live.body', event.stream.joinOpensMinutesBefore) }}<template v-if="event.stream.replayDays"> {{ t('event.live.replay', event.stream.replayDays) }}</template></p>
        </section>

        <section v-if="event.faqs.length && !off" aria-labelledby="faq-h">
          <h2 id="faq-h" :class="h2">{{ t('event.faqs') }}</h2>
          <EventFaqs :faqs="event.faqs" :lang="translation?.lang" class="mt-4" />
        </section>

        <!-- The policy (and the questions above) are for an event that happens: they never limit the refund of a cancelled one. -->
        <section v-if="event.refundPolicy && !off" aria-labelledby="policy-h">
          <h2 id="policy-h" :class="h2">{{ t('event.refundPolicy') }}</h2>
          <p class="mt-3 flex max-w-prose gap-3 text-ink-2"><RotateCcw class="mt-1 h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /> <span :lang="translation?.lang" class="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">{{ event.refundPolicy }}</span></p>
        </section>

        <EventQa v-if="!off" :event="event" />

        <EventShare v-if="!off" :title="event.title" :url="url" />

        <section class="border-t border-line pt-6" :aria-label="t('event.organizer.label')">
          <NuxtLink :to="organizerPath" class="group flex items-center gap-4 rounded-card">
            <UiOrgMark :src="event.organizer.logo" :name="event.organizer.name" class="h-12 w-12 rounded-full font-display text-2xl" />
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5 font-medium"><span class="truncate underline-offset-4 group-hover:underline">{{ event.organizer.name }}</span> <BadgeCheck v-if="event.organizer.verified" class="h-4 w-4 shrink-0 text-ok" :aria-label="t('event.organizer.verified')" /></span>
              <span class="block text-sm text-mute">{{ t('event.organizer.events', event.organizer.events) }}</span>
            </span>
            <ChevronRight class="h-5 w-5 shrink-0 text-mute transition-transform duration-150 group-hover:translate-x-0.5" :stroke-width="1.5" aria-hidden />
          </NuxtLink>
        </section>
      </div>

      <aside ref="panel" class="min-w-0 scroll-mt-24 lg:sticky lg:top-24 lg:self-start" aria-labelledby="tix-h">
        <!-- Not bookable: the panel is a spent ticket. A rubber stamp says why, the prices stay as a record, and the stub says where to go next. -->
        <div v-if="blockKind" class="relative rounded-card bg-tint ring-1 ring-line">
          <div class="px-5 pb-6 pt-5">
            <h2 id="tix-h" class="font-sans text-sm font-medium text-mute">{{ t('event.tickets.title') }}</h2>
            <p class="mt-5 inline-block max-w-full -rotate-3 rounded-tag border-2 border-current px-3 py-1.5 font-display text-4xl font-semibold leading-none opacity-80 shadow-[0_0_0_2px_var(--tint),0_0_0_3px_currentColor] [overflow-wrap:anywhere]" :class="blockKind === 'cancelled' ? 'text-bad' : 'text-ink'">{{ t(`event.closed.stamp.${blockKind}`) }}</p>
            <p class="mt-6 text-ink-2">{{ block }}</p>
            <p v-if="blockKind === 'ended'" class="meta mt-1">{{ t('event.closed.endedOn', { date: fmtDate(event.endsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, zone) }) }}</p>
          </div>
          <template v-if="rows.length">
            <p class="meta px-5 pb-2">{{ t('event.closed.prices') }}</p>
            <ul>
              <li v-for="r in rows" :key="r.tier.id" class="flex items-baseline justify-between gap-4 border-t border-line px-5 py-3 text-sm text-mute">
                <span class="min-w-0 [overflow-wrap:anywhere]">{{ r.tier.name }}</span><span class="tabular shrink-0" :class="blockKind === 'paused' ? '' : 'line-through decoration-ink/30'">{{ naira(allIn(r.tier), cur) }}</span>
              </li>
            </ul>
          </template>
          <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
          <div class="p-5">
            <p v-if="!off" class="text-sm text-mute">{{ t('event.closed.haveTicket') }} <NuxtLink :to="localePath('/tickets')" class="font-medium text-ink underline underline-offset-4 hover:text-brand-ink">{{ t('site.nav.tickets') }}</NuxtLink></p>
            <UiAppButton variant="outline" block :class="off ? '' : 'mt-4'" :to="localePath('/events')">{{ t('event.closed.next') }}</UiAppButton>
          </div>
        </div>
        <CouponNotice v-if="!blockKind" :organizer-id="event.organizer.id" class="mb-3" />
        <div v-if="!blockKind" class="relative rounded-card bg-surface shadow-soft ring-1 ring-line">
          <h2 id="tix-h" class="px-5 pt-5 font-display text-3xl font-semibold">{{ t('event.tickets.title') }}</h2>
          <ul class="mt-3">
            <li v-for="r in rows" :key="r.tier.id" class="border-t border-line px-5 py-4 transition-[background-color,box-shadow] duration-150" :class="(qty[r.tier.id] ?? 0) > 0 ? 'bg-tint shadow-[inset_3px_0_0_var(--brand)]' : ''">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="flex flex-wrap items-center gap-2 font-medium" :class="r.state === 'on-sale' ? '' : 'text-mute'"><span class="min-w-0 [overflow-wrap:anywhere]">{{ r.tier.name }}</span>
                    <span v-if="r.tier.groupSize > 1" class="inline-flex items-center gap-1 rounded-tag bg-night px-2 py-0.5 text-xs font-medium text-white"><Users class="h-3 w-3" :stroke-width="1.5" aria-hidden /> {{ admitsLabel(r.tier.groupSize) }}</span>
                  </p>
                  <p v-if="r.tier.description" class="text-sm text-mute [overflow-wrap:anywhere]">{{ r.tier.description }}</p>
                </div>
                <div class="shrink-0 text-right">
                  <p class="tabular font-display text-2xl font-semibold leading-none" :class="r.state === 'on-sale' ? '' : 'text-mute'">{{ naira(allIn(r.tier), cur) }}</p>
                  <p v-if="r.tier.fee" class="tabular mt-1 text-xs text-mute">{{ t('event.tickets.inclFee', { fee: fmtNaira(r.tier.fee, cur) }) }}</p>
                  <p v-if="r.tier.groupSize > 1 && r.tier.price > 0" class="tabular mt-1 text-xs text-mute">{{ t('event.tickets.each', { price: naira(Math.round(allIn(r.tier) / r.tier.groupSize), cur) }) }}</p>
                </div>
              </div>
              <ul v-if="r.tier.perks.length" class="mt-2 flex flex-wrap gap-x-3 gap-y-1"><li v-for="p in r.tier.perks" :key="p" class="text-xs text-mute [overflow-wrap:anywhere]">{{ p }}</li></ul>
              <div class="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <p v-if="r.state === 'sold-out'" class="text-sm font-medium text-bad">{{ t('site.card.soldOut') }}</p>
                <p v-else-if="r.state === 'ended'" class="text-sm font-medium text-mute">{{ t('site.card.salesEnded') }}</p>
                <p v-else-if="r.state === 'scheduled'" class="inline-flex items-start gap-1.5 text-sm font-medium text-ink-2"><Clock class="mt-0.5 h-3.5 w-3.5 shrink-0" :stroke-width="1.5" aria-hidden /> {{ r.tier.salesStartsAt ? t('event.tickets.salesStart', { date: moment(r.tier.salesStartsAt) }) : t('event.tickets.soon') }}</p>
                <template v-else>
                  <p class="min-w-0 text-xs text-mute">
                    <span v-if="r.tier.remaining <= 20" class="block font-medium text-warn">{{ t('event.tickets.onlyLeft', r.tier.remaining) }}</span>
                    <span v-if="r.min > 1" class="block">{{ t('event.tickets.minPerOrder', { n: r.min }) }}</span>
                    <span v-if="(qty[r.tier.id] ?? 0) >= r.max" class="block">{{ t('event.tickets.maxPerOrder', { n: r.max }) }}</span>
                    <span v-else-if="r.tier.salesEndsAt" class="block">{{ t('event.tickets.salesEnd', { date: moment(r.tier.salesEndsAt) }) }}</span>
                  </p>
                  <div class="ml-auto flex shrink-0 items-center gap-1 rounded-ctl ring-1 ring-line">
                    <button type="button" class="grid h-9 w-9 place-items-center rounded-ctl text-ink transition-colors duration-150 hover:bg-tint-2 disabled:opacity-35" :disabled="!((qty[r.tier.id] ?? 0) > 0)" :aria-label="t('event.tickets.removeOne', { name: r.tier.name })" @click="step(r, -1)"><Minus class="h-4 w-4" :stroke-width="1.5" aria-hidden /></button>
                    <span class="tabular min-w-5 text-center font-medium" aria-live="polite">{{ qty[r.tier.id] ?? 0 }}</span>
                    <button type="button" class="grid h-9 w-9 place-items-center rounded-ctl text-ink transition-colors duration-150 hover:bg-tint-2 disabled:opacity-35" :disabled="(qty[r.tier.id] ?? 0) >= r.max" :aria-label="t('event.tickets.addOne', { name: r.tier.name })" @click="step(r, 1)"><Plus class="h-4 w-4" :stroke-width="1.5" aria-hidden /></button>
                  </div>
                </template>
              </div>
            </li>
          </ul>
          <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
          <div class="p-5">
            <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><span class="text-sm text-mute">{{ t('event.tickets.count', count) }}, {{ t('event.tickets.people', people) }}</span><span class="tabular font-display text-4xl font-semibold leading-none">{{ count ? naira(total, cur) : fmtNaira(0, cur) }}</span></div>
            <p v-if="count && lines.some((l) => l.tier.fee)" class="mt-1 text-right text-xs text-mute">{{ t('event.tickets.allIn') }}</p>
            <p v-if="people > 1" class="mt-3 flex items-start gap-2 text-xs text-mute"><Users class="mt-0.5 h-3.5 w-3.5 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('event.tickets.groupNote') }}</p>
            <UiAppButton size="lg" block class="mt-4" :disabled="count === 0" @click="checkout">{{ count ? t('event.tickets.checkout') : idle || t('event.tickets.select') }}</UiAppButton>
            <p class="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-mute"><Clock class="h-3.5 w-3.5 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('event.tickets.confirmed') }}</p>
          </div>
        </div>
      </aside>
    </div>

    <section v-if="more.length" class="mt-24 border-t-2 border-ink pt-4" aria-labelledby="more-h">
      <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2"><h2 id="more-h" class="min-w-0 font-display text-4xl font-semibold [overflow-wrap:anywhere] sm:text-5xl">{{ t('event.more', { name: event.organizer.name }) }}</h2><NuxtLink :to="organizerPath" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('event.organizer.view') }}</NuxtLink></div>
      <div class="mt-6 grid gap-6 md:grid-cols-3"><EventCard v-for="e in more" :key="e.id" :event="e" /></div>
    </section>
    <section v-if="similar.length" class="mt-24 border-t-2 border-ink pt-4" aria-labelledby="sim-h">
      <h2 id="sim-h" class="font-display text-4xl font-semibold sm:text-5xl">{{ t('event.similar') }}</h2>
      <div class="mt-6 grid gap-6 md:grid-cols-3"><EventCard v-for="e in similar" :key="e.id" :event="e" /></div>
    </section>
    <!-- Phones: the ticket's stub rides along at the bottom of the screen. -->
    <div class="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-dashed border-line bg-paper/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-3 backdrop-blur transition-transform duration-300 ease-expo motion-reduce:transition-none lg:hidden"
      :class="barOff ? 'translate-y-full' : ''" :inert="barOff" :aria-label="t('event.tickets.title')" role="region">
      <div v-if="blockKind" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="min-w-0"><span class="block font-display text-2xl font-semibold leading-none" :class="blockKind === 'cancelled' ? 'text-bad' : 'text-ink'">{{ t(`event.closed.stamp.${blockKind}`) }}</span><span v-if="blockKind === 'ended'" class="meta mt-1 block truncate">{{ fmtDate(event.endsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, zone) }}</span></p>
        <UiAppButton variant="outline" class="grow sm:grow-0" :to="localePath('/events')">{{ t('event.closed.next') }}</UiAppButton>
      </div>
      <div v-else class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="min-w-0">
          <span class="meta block">{{ count ? t('event.tickets.count', count) : offer?.state === 'on-sale' ? t('event.bar.onSale') : idle || t('event.tickets.title') }}</span>
          <span class="tabular block font-display text-2xl font-semibold leading-none">{{ count ? naira(total, cur) : priceText }}</span>
        </p>
        <UiAppButton v-if="count" class="grow sm:grow-0" @click="checkout">{{ t('event.tickets.checkout') }}</UiAppButton>
        <UiAppButton v-else class="grow sm:grow-0" :variant="offer?.state === 'on-sale' ? 'brand' : 'outline'" @click="toPanel">{{ offer?.state === 'on-sale' ? t('event.bar.get') : t('event.tickets.title') }}</UiAppButton>
      </div>
    </div>
  </div>
</template>
