<script setup lang="ts">
import { CalendarPlus, ChevronDown, CreditCard, MapPin, MessageCircle, QrCode, ReceiptText, Sun } from 'lucide-vue-next'
import type { ApiOrder } from '~/utils/api'

/*
 * My tickets: every order of the signed-in account, from the API. A paid order shows each of its tickets as a
 * pass with its QR code (`LYK1:<code>`, what the door scans; TicketStub). Signed out, the page finds the
 * tickets someone bought without an account (TicketsDevice, TicketsFind). Checkouts still open can be paid or given up;
 * refunds show where they stand. Five orders a page, the page in the address.
 * On a phone an order is folded like a ticket in a pocket: what, when, where, and on the stub the button that
 * shows the codes full screen (TicketDoor). Names, prices, receipt and the rest open under "Details".
 */
definePageMeta({ layout: 'me' })
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
useHead(() => ({ title: `${t('tickets.title')} · Lykpass` }))
const auth = useAuth()
const api = useTicketsApi()
const toast = useToast()
const { confirm } = useConfirm()
const refundNote = useRefundNote()

const ready = ref(false)
/*
 * Each tab is its own question to the API (GET /orders?when=UPCOMING|PAST), five orders a page by
 * cursor: nothing is downloaded beyond the page shown. The tab and the page live in the address.
 */
const PER_PAGE = 5
type Tab = 'upcoming' | 'past'
const tab = ref<Tab>(route.query.tab === 'past' ? 'past' : 'upcoming')
let wantPage = Math.min(50, Math.max(1, Number.parseInt(String(route.query.page ?? '1'), 10) || 1))
const list = useCursorPages<ApiOrder>(async (cursor) => {
  const res = await api.mine({ cursor, when: tab.value === 'upcoming' ? 'UPCOMING' : 'PAST', limit: PER_PAGE })
  return { items: res.items, next: res.pagination?.has_more ? res.pagination.next_cursor ?? null : null }
})
const rows = computed(() => list.items.value ?? [])
const loading = computed(() => list.items.value === null && !list.failed.value)
const failed = computed(() => list.failed.value)
/** Whether there is anything in the other tab, read once when this one is empty: no orders at all shows the welcome. */
const otherHas = ref<boolean | null>(null)
const none = computed(() => list.items.value !== null && !rows.value.length && list.page.value === 1 && otherHas.value === false)
const load = () => { otherHas.value = null; void list.load() }
watch(tab, load)
watch(list.items, async (items) => {
  if (items && !items.length && list.page.value === 1 && otherHas.value === null) {
    try { otherHas.value = (await api.mine({ when: tab.value === 'upcoming' ? 'PAST' : 'UPCOMING', limit: 1 })).items.length > 0 } catch { otherHas.value = true }
  }
  if (items && wantPage > 1) { const n = wantPage; wantPage = 1; await list.reach(n) }
})
watch([tab, list.page], () => {
  const query = { ...route.query, tab: tab.value === 'past' ? 'past' : undefined, page: list.page.value > 1 ? String(list.page.value) : undefined }
  if (query.tab !== route.query.tab || query.page !== route.query.page) void router.replace({ query })
})
const highlight = computed(() => String(route.query.order ?? ''))

onMounted(async () => {
  await auth.restore()
  ready.value = true
  if (!auth.signedIn.value) return
  // Back from paying: open the tab and the page that hold that order, and bring it into view.
  const id = highlight.value
  if (id) {
    try {
      const o = await api.order(id)
      tab.value = new Date(o.event.ends_at).getTime() < Date.now() ? 'past' : 'upcoming'
      wantPage = 1
    } catch { /* the list opens as usual */ }
  }
  await list.load()
  if (!id) return
  toggle(id, true)
  for (let i = 0; i < 20 && !rows.value.some((o) => o.id === id) && !list.last.value; i++) {
    const before = list.page.value
    await list.go(before + 1)
    if (list.page.value === before) break
  }
  await nextTick()
  document.getElementById(`o-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
})


const pay = (o: ApiOrder) => { if (o.payment?.url) window.location.assign(o.payment.url) }
const cancel = async (o: ApiOrder) => {
  const ok = await confirm({ title: t('order.cancel.title'), body: t('order.cancel.body'), confirmLabel: t('order.cancel.confirm'), cancelLabel: t('order.cancel.keep'), tone: 'bad' })
  if (!ok) return
  try {
    await api.cancel(o.id)
    await list.refresh()
    toast.push(t('order.cancel.done'))
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('order.loadFailed'), { tone: 'bad' }) }
}

const when = (o: ApiOrder) => `${fmtDate(o.event.starts_at, { weekday: 'long', day: 'numeric', month: 'long' }, o.event.timezone)}, ${fmtTime(o.event.starts_at, o.event.timezone)} ${zoneLabel(o.event.timezone, o.event.starts_at)}`
const { calendar, directions } = useOutingLinks()

/* Phones: which orders are unfolded, and the codes of one of them held up at the door. */
const unfolded = ref<string[]>([])
const toggle = (id: string, open = !unfolded.value.includes(id)) => { unfolded.value = open ? [...unfolded.value, id] : unfolded.value.filter((x) => x !== id) }
const codes = (o: ApiOrder) => (o.status === 'PAID' && !eventOff(o) && !eventOver(o) ? o.tickets.filter((x) => x.code).length : 0)
/** The soonest one that can be shown: the only orange button, so the eye lands on it. */
const soonest = computed(() => rows.value.find((o) => codes(o))?.id)
const shown = ref<ApiOrder | null>(null)
const door = ref(false)
const show = async (o: ApiOrder) => { shown.value = o; await nextTick(); door.value = true }
watch(door, (v) => { if (!v) void list.refresh() })

const payable = (o: ApiOrder) => o.status === 'PENDING' && !eventOff(o)
const links = (o: ApiOrder) => [
  ...(o.status === 'PAID' && !eventOff(o) && tab.value === 'upcoming' ? [
    { id: 'calendar', to: calendar(o.event), out: true, icon: CalendarPlus, label: t('tickets.addToCalendar') },
    ...(directions(o.event) ? [{ id: 'directions', to: directions(o.event), out: true, icon: MapPin, label: t('tickets.directions') }] : []),
  ] : []),
  { id: 'receipt', to: localePath(`/orders/${o.id}`), out: false, icon: ReceiptText, label: t('tickets.receipt') },
  { id: 'help', to: localePath('/support'), out: false, icon: MessageCircle, label: t('tickets.askSupport') },
]
</script>

<template>
  <div class="px-4 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-8 lg:pt-10" :class="ready && !auth.signedIn.value ? 'mx-auto max-w-[70rem]' : ''">
    <h1 class="font-display text-4xl font-semibold leading-none [overflow-wrap:anywhere] sm:text-5xl">{{ t('tickets.title') }}</h1>

    <TicketsDevice v-if="ready && !auth.signedIn.value" class="mt-8" />

    <BookingFind v-if="ready && !auth.signedIn.value" class="mt-8" />

    <TicketsFind v-if="ready && !auth.signedIn.value" class="mt-6" />

    <div v-else-if="!ready || loading" class="mt-8 space-y-6" aria-busy="true" :aria-label="t('tickets.loading')"><div v-for="n in 2" :key="n" class="skel h-64 rounded-card md:h-72" /></div>

    <div v-else-if="failed" class="mx-auto mt-12 max-w-md text-center" role="alert">
      <p class="font-display text-2xl font-semibold">{{ t('tickets.failed') }}</p>
      <UiAppButton class="mt-5" @click="load">{{ t('common.retry') }}</UiAppButton>
    </div>

    <div v-else-if="none" class="mx-auto mt-16 max-w-md text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h2 class="mt-4 font-display text-2xl font-semibold">{{ t('tickets.empty.title') }}</h2>
      <p class="mt-2 text-mute">{{ t('tickets.empty.body') }}</p>
      <UiAppButton :to="localePath('/events')" class="mt-6">{{ t('tickets.empty.cta') }}</UiAppButton>
    </div>

    <template v-else>
      <div role="tablist" :aria-label="t('tickets.title')" class="mt-5 flex rounded-card bg-tint p-1 sm:mt-6 sm:inline-flex sm:max-w-full">
        <button v-for="k in (['upcoming', 'past'] as const)" :key="k" type="button" role="tab" :aria-selected="tab === k" class="min-h-11 min-w-0 rounded-ctl px-4 py-2 text-sm font-semibold transition-colors max-sm:flex-1 sm:min-h-10" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ t(`tickets.tabs.${k}`) }}</button>
      </div>
      <p v-if="tab === 'upcoming' && rows.some((o) => o.status === 'PAID' && !eventOff(o))" class="mt-4 flex items-start max-md:hidden gap-2 text-sm text-mute"><Sun class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('tickets.brightness') }}</p>
      <p v-if="!rows.length" class="mt-10 text-center text-mute">{{ tab === 'upcoming' ? t('tickets.noneUpcoming') : t('tickets.nonePast') }}</p>

      <ul id="tickets-list" class="mt-4 scroll-mt-24 space-y-4 sm:mt-6 md:space-y-6">
        <li v-for="o in rows" :id="`o-${o.id}`" :key="o.id" class="relative scroll-mt-24 rounded-card bg-surface shadow-soft md:grid md:grid-cols-[minmax(0,1fr)_17rem]" :class="highlight === o.id ? 'ring-2 ring-brand' : 'ring-1 ring-line'">
          <div class="min-w-0 p-4 sm:p-8">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <!-- A free ticket of a cancelled event: nothing was paid, so "Refunded" would only puzzle. -->
              <span v-if="o.total || !eventOff(o)" class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="orderBadge(o).tone">{{ t(orderBadge(o).label) }}</span>
              <span v-if="o.event.status === 'CANCELLED'" class="rounded-tag bg-bad-tint px-2.5 py-1 text-xs font-semibold text-bad">{{ t('tickets.eventCancelled') }}</span>
              <span class="text-xs text-mute">{{ t('booking.id') }} <span class="font-mono text-sm font-semibold text-ink">{{ o.reference }}</span></span>
            </div>
            <NuxtLink :to="localePath(`/events/${o.event.slug}`)" class="mt-2.5 block font-display text-[1.75rem] font-semibold leading-none underline-offset-4 [overflow-wrap:anywhere] hover:underline sm:mt-3 sm:text-4xl">{{ o.event.title }}</NuxtLink>
            <p class="mt-2 text-mute">{{ when(o) }}</p>
            <p v-if="o.event.venue || o.event.city" class="text-mute [overflow-wrap:anywhere]">{{ o.event.venue }}<span v-if="o.event.address" class="max-md:hidden">{{ o.event.venue ? ', ' : '' }}{{ o.event.address }}</span>{{ o.event.city ? `${o.event.venue || o.event.address ? ', ' : ''}${o.event.city}` : '' }}</p>
            <p class="mt-3 text-sm font-medium [overflow-wrap:anywhere] max-md:hidden">{{ t('tickets.soldBy', { name: o.event.organizer_name }) }}</p>

            <p v-if="refundNote(o)" class="mt-4 rounded-ctl bg-grp p-3 text-sm [overflow-wrap:anywhere] md:hidden">{{ refundNote(o)?.body }} {{ refundNote(o)?.sent }}</p>
            <p v-else-if="o.status === 'PENDING'" class="mt-4 rounded-ctl bg-warn-tint p-3 text-sm text-warn md:hidden">{{ o.payment?.expires_at ? t('order.pending.leftBody', { time: fmtTime(o.payment.expires_at) }) : t('order.pending.leftBodyNoTime') }}</p>

            <!-- The stub on a phone: below the tear line, the one thing to press, then the rest folded away. -->
            <div class="relative -mx-4 mt-4 border-t-[1.5px] border-dashed border-line px-4 sm:-mx-8 sm:px-8 md:hidden" :class="[codes(o) || payable(o) ? 'pt-4' : '', unfolded.includes(o.id) ? '' : '-mb-4 sm:-mb-8']">
              <span class="ticket-notch ticket-notch-l -top-[8px]" aria-hidden="true" /><span class="ticket-notch ticket-notch-r -top-[8px]" aria-hidden="true" />
              <UiAppButton v-if="codes(o)" size="lg" block :variant="soonest === o.id ? 'brand' : 'soft'" @click="show(o)"><QrCode class="h-5 w-5 shrink-0" aria-hidden /> {{ t('me.home.show', { n: codes(o) }, codes(o)) }}</UiAppButton>
              <div v-else-if="payable(o)" class="flex flex-wrap gap-1">
                <UiAppButton v-if="o.payment?.url" size="lg" class="grow" @click="pay(o)">{{ t('order.pending.resume') }}</UiAppButton>
                <UiAppButton variant="ghost" size="lg" class="max-[22rem]:grow" @click="cancel(o)">{{ t('order.cancel.action') }}</UiAppButton>
              </div>
              <button type="button" class="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-ctl px-2 text-left text-sm font-medium" :aria-expanded="unfolded.includes(o.id)" :aria-controls="`d-${o.id}`" @click="toggle(o.id)">
                <span class="min-w-0"><span>{{ t('tickets.details') }}</span><span class="sr-only">: {{ o.event.title }}</span></span>
                <ChevronDown class="h-5 w-5 shrink-0 text-mute transition-transform duration-200 ease-expo" :class="unfolded.includes(o.id) ? 'rotate-180' : ''" :stroke-width="1.5" aria-hidden />
              </button>
            </div>

            <div :id="`d-${o.id}`" :class="unfolded.includes(o.id) ? '' : 'max-md:hidden'">
              <p class="pb-4 text-sm text-mute [overflow-wrap:anywhere] md:hidden">{{ t('tickets.soldBy', { name: o.event.organizer_name }) }}<template v-if="o.event.address"> · {{ o.event.address }}</template></p>
              <dl class="grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm sm:grid-cols-3 md:mt-5">
                <div class="min-w-0"><dt class="text-mute">{{ t('tickets.dl.ticket') }}</dt><dd class="mt-1 font-medium [overflow-wrap:anywhere]"><span v-for="l in o.lines" :key="l.tier_id ?? l.name" class="block">{{ l.quantity }} × {{ l.name }}</span></dd></div>
                <div class="min-w-0"><dt class="text-mute">{{ t('tickets.dl.admits') }}</dt><dd class="mt-1 font-medium">{{ t('tickets.people', o.admits) }}</dd></div>
                <div class="min-w-0 max-sm:col-span-2"><dt class="text-mute">{{ t(o.paid_at || !o.total ? 'tickets.dl.paid' : 'tickets.dl.toPay') }}</dt><dd class="tabular mt-1 font-display text-2xl font-semibold leading-none">{{ o.total ? money(o.total, o.currency) : t('common.free') }}</dd></div>
              </dl>

              <p v-if="refundNote(o)" class="mt-5 rounded-card bg-grp max-md:hidden p-3.5 text-sm [overflow-wrap:anywhere]">{{ refundNote(o)?.body }} {{ refundNote(o)?.sent }}</p>
              <p v-else-if="o.status === 'PENDING'" class="mt-5 rounded-card bg-warn-tint max-md:hidden p-3.5 text-sm text-warn">{{ o.payment?.expires_at ? t('order.pending.leftBody', { time: fmtTime(o.payment.expires_at) }) : t('order.pending.leftBodyNoTime') }}</p>

              <ul class="mt-4 divide-y divide-line border-y border-line md:hidden">
                <li v-for="l in links(o)" :key="l.id"><NuxtLink :to="l.to" :target="l.out ? '_blank' : undefined" class="flex min-h-12 items-center gap-3 py-2 text-[0.95rem] font-medium active:bg-tint"><component :is="l.icon" class="h-5 w-5 shrink-0 text-mute" :stroke-width="1.5" aria-hidden /> <span class="min-w-0">{{ l.label }}</span></NuxtLink></li>
              </ul>
              <div class="mt-5 flex flex-wrap gap-2 max-md:hidden">
                <template v-if="payable(o)">
                  <UiAppButton v-if="o.payment?.url" @click="pay(o)"><CreditCard class="h-4 w-4" aria-hidden /> {{ t('order.pending.resume') }}</UiAppButton>
                  <UiAppButton variant="ghost" @click="cancel(o)">{{ t('order.cancel.action') }}</UiAppButton>
                </template>
                <UiAppButton v-for="l in links(o)" :key="l.id" :variant="l.out ? 'outline' : 'ghost'" :to="l.to" :target="l.out ? '_blank' : undefined"><component :is="l.icon" class="h-4 w-4" aria-hidden /> {{ l.label }}</UiAppButton>
              </div>
              <details v-if="o.status === 'PAID' && !eventOff(o)" class="group/r text-sm max-md:mt-1 md:mt-4">
                <summary class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-medium text-mute hover:text-ink md:min-h-10 md:justify-start md:gap-1.5 [&::-webkit-details-marker]:hidden">{{ t('tickets.refundPolicy') }} <ChevronDown class="h-5 w-5 shrink-0 transition-transform duration-200 ease-expo md:h-4 md:w-4 group-open/r:rotate-180" :stroke-width="1.5" aria-hidden /></summary>
                <p class="whitespace-pre-line text-mute [overflow-wrap:anywhere]">{{ o.event.refund_policy || t('checkout.refund.none') }}</p>
                <p class="mt-2 text-xs text-mute">{{ t('tickets.refundHow') }}</p>
              </details>
            </div>
          </div>

          <!-- The stub: one ticket at a time, the part that is scanned at the door. -->
          <TicketStub :order="o" :editable="tab === 'upcoming' && !eventOff(o)" :class="unfolded.includes(o.id) && o.status === 'PAID' && !eventOff(o) ? '' : 'max-md:hidden'" />
        </li>
      </ul>
      <UiPager :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="rows.length" :busy="list.turning.value" scroll-to="tickets-list" @update:model-value="list.go" />
    </template>

    <!-- Signed in, the tickets come first; a booking made with another email is the exception, one press away. -->
    <details v-if="ready && auth.signedIn.value && !loading" class="group mt-10 border-y border-line sm:mt-12">
      <summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden"><span class="min-w-0"><span class="font-medium">{{ t('me.find.title') }}</span> <span class="text-mute">{{ t('me.find.body') }}</span></span><ChevronDown class="h-4 w-4 shrink-0 text-mute transition-transform duration-200 group-open:rotate-180" aria-hidden /></summary>
      <BookingFind class="mb-6 mt-2" />
    </details>
    <TicketDoor v-if="shown" v-model:open="door" :event="shown.event" :tickets="shown.tickets" />
  </div>
</template>
