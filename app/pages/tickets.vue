<script setup lang="ts">
import { CalendarPlus, ChevronDown, CreditCard, MapPin, MessageCircle, ReceiptText, Sun } from 'lucide-vue-next'
import type { ApiOrder } from '~/utils/api'

/*
 * My tickets: every order of the signed-in account, from the API. A paid order shows each of its tickets as a
 * pass with its QR code (`LYK1:<code>`, what the door scans; TicketStub). Signed out, the page finds the
 * tickets someone bought without an account (TicketsDevice, TicketsFind). Checkouts still open can be paid or given up;
 * refunds show where they stand. Five orders a page, the page in the address.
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
</script>

<template>
  <div class="px-5 pb-16 pt-8 sm:px-8 lg:pt-10" :class="ready && !auth.signedIn.value ? 'mx-auto max-w-[70rem]' : ''">
    <h1 class="font-display text-4xl font-semibold leading-none [overflow-wrap:anywhere] sm:text-5xl">{{ t('tickets.title') }}</h1>

    <TicketsDevice v-if="ready && !auth.signedIn.value" class="mt-8" />

    <BookingFind v-if="ready && !auth.signedIn.value" class="mt-8" />

    <TicketsFind v-if="ready && !auth.signedIn.value" class="mt-6" />

    <div v-else-if="!ready || loading" class="mt-8 space-y-6" aria-busy="true" :aria-label="t('tickets.loading')"><div class="skel h-72 rounded-card" /><div class="skel h-72 rounded-card" /></div>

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
      <div role="tablist" :aria-label="t('tickets.title')" class="mt-6 inline-flex max-w-full rounded-card bg-tint p-1">
        <button v-for="k in (['upcoming', 'past'] as const)" :key="k" type="button" role="tab" :aria-selected="tab === k" class="min-h-10 min-w-0 rounded-ctl px-4 py-2 text-sm font-semibold transition-colors" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ t(`tickets.tabs.${k}`) }}</button>
      </div>
      <p v-if="tab === 'upcoming' && rows.some((o) => o.status === 'PAID' && !eventOff(o))" class="mt-4 flex items-start gap-2 text-sm text-mute"><Sun class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('tickets.brightness') }}</p>
      <p v-if="!rows.length" class="mt-10 text-center text-mute">{{ tab === 'upcoming' ? t('tickets.noneUpcoming') : t('tickets.nonePast') }}</p>

      <ul id="tickets-list" class="mt-6 scroll-mt-24 space-y-6">
        <li v-for="o in rows" :id="`o-${o.id}`" :key="o.id" class="relative scroll-mt-24 rounded-card bg-surface shadow-soft md:grid md:grid-cols-[minmax(0,1fr)_17rem]" :class="highlight === o.id ? 'ring-2 ring-brand' : 'ring-1 ring-line'">
          <div class="min-w-0 p-5 sm:p-8">
            <div class="flex flex-wrap items-center gap-2">
              <!-- A free ticket of a cancelled event: nothing was paid, so "Refunded" would only puzzle. -->
              <span v-if="o.total || !eventOff(o)" class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="orderBadge(o).tone">{{ t(orderBadge(o).label) }}</span>
              <span v-if="o.event.status === 'CANCELLED'" class="rounded-tag bg-bad-tint px-2.5 py-1 text-xs font-semibold text-bad">{{ t('tickets.eventCancelled') }}</span>
              <span class="text-xs text-mute">{{ t('booking.id') }} <span class="font-mono text-sm font-semibold text-ink">{{ o.reference }}</span></span>
            </div>
            <NuxtLink :to="localePath(`/events/${o.event.slug}`)" class="mt-3 block font-display text-3xl font-semibold leading-none underline-offset-4 [overflow-wrap:anywhere] hover:underline sm:text-4xl">{{ o.event.title }}</NuxtLink>
            <p class="mt-2 text-mute">{{ when(o) }}</p>
            <p v-if="o.event.venue || o.event.city" class="text-mute [overflow-wrap:anywhere]">{{ [o.event.venue, o.event.address, o.event.city].filter(Boolean).join(', ') }}</p>
            <p class="mt-3 text-sm font-medium [overflow-wrap:anywhere]">{{ t('tickets.soldBy', { name: o.event.organizer_name }) }}</p>

            <dl class="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm sm:grid-cols-3">
              <div class="min-w-0"><dt class="text-mute">{{ t('tickets.dl.ticket') }}</dt><dd class="mt-1 font-medium [overflow-wrap:anywhere]"><span v-for="l in o.lines" :key="l.tier_id ?? l.name" class="block">{{ l.quantity }} × {{ l.name }}</span></dd></div>
              <div class="min-w-0"><dt class="text-mute">{{ t('tickets.dl.admits') }}</dt><dd class="mt-1 font-medium">{{ t('tickets.people', o.admits) }}</dd></div>
              <div class="min-w-0 max-sm:col-span-2"><dt class="text-mute">{{ t('tickets.dl.paid') }}</dt><dd class="tabular mt-1 font-display text-2xl font-semibold leading-none">{{ o.total ? money(o.total, o.currency) : t('common.free') }}</dd></div>
            </dl>

            <p v-if="refundNote(o)" class="mt-5 rounded-card bg-grp p-3.5 text-sm [overflow-wrap:anywhere]">{{ refundNote(o)?.body }} {{ refundNote(o)?.sent }}</p>
            <p v-else-if="o.status === 'PENDING'" class="mt-5 rounded-card bg-warn-tint p-3.5 text-sm text-warn">{{ o.payment?.expires_at ? t('order.pending.leftBody', { time: fmtTime(o.payment.expires_at) }) : t('order.pending.leftBodyNoTime') }}</p>

            <div class="mt-5 flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:whitespace-normal">
              <template v-if="o.status === 'PENDING' && !eventOff(o)">
                <UiAppButton v-if="o.payment?.url" @click="pay(o)"><CreditCard class="h-4 w-4" aria-hidden /> {{ t('order.pending.resume') }}</UiAppButton>
                <UiAppButton variant="ghost" @click="cancel(o)">{{ t('order.cancel.action') }}</UiAppButton>
              </template>
              <template v-else-if="o.status === 'PAID' && !eventOff(o) && tab === 'upcoming'">
                <UiAppButton variant="outline" :to="calendar(o.event)" target="_blank"><CalendarPlus class="h-4 w-4" aria-hidden /> {{ t('tickets.addToCalendar') }}</UiAppButton>
                <UiAppButton v-if="directions(o.event)" variant="outline" :to="directions(o.event)" target="_blank"><MapPin class="h-4 w-4" aria-hidden /> {{ t('tickets.directions') }}</UiAppButton>
              </template>
              <UiAppButton variant="ghost" :to="localePath(`/orders/${o.id}`)"><ReceiptText class="h-4 w-4" aria-hidden /> {{ t('tickets.receipt') }}</UiAppButton>
              <UiAppButton variant="ghost" :to="localePath('/support')"><MessageCircle class="h-4 w-4" aria-hidden /> {{ t('tickets.askSupport') }}</UiAppButton>
            </div>
            <details v-if="o.status === 'PAID' && !eventOff(o)" class="mt-4 text-sm">
              <summary class="cursor-pointer py-2 font-medium text-mute hover:text-ink">{{ t('tickets.refundPolicy') }}</summary>
              <p class="whitespace-pre-line text-mute [overflow-wrap:anywhere]">{{ o.event.refund_policy || t('checkout.refund.none') }}</p>
              <p class="mt-2 text-xs text-mute">{{ t('tickets.refundHow') }}</p>
            </details>
          </div>

          <!-- The stub: one ticket at a time, the part that is scanned at the door. -->
          <TicketStub :order="o" :editable="tab === 'upcoming' && !eventOff(o)" />
        </li>
      </ul>
      <UiPager :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="rows.length" :busy="list.turning.value" scroll-to="tickets-list" @update:model-value="list.go" />
    </template>

    <!-- Signed in, the tickets come first; a booking made with another email is the exception, one press away. -->
    <details v-if="ready && auth.signedIn.value && !loading" class="group mt-12 border-y border-line">
      <summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden"><span class="min-w-0"><span class="font-medium">{{ t('me.find.title') }}</span> <span class="text-mute">{{ t('me.find.body') }}</span></span><ChevronDown class="h-4 w-4 shrink-0 text-mute transition-transform duration-200 group-open:rotate-180" aria-hidden /></summary>
      <BookingFind class="mb-6 mt-2" />
    </details>
  </div>
</template>
