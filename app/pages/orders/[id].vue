<script setup lang="ts">
import { CalendarPlus, CalendarX2, CircleCheck, CircleX, Clock, Copy, CreditCard, Download, Loader2, LogIn, MapPin, ReceiptText, RotateCcw, Search, Sun, Ticket, UserPlus, XCircle } from 'lucide-vue-next'
import type { ApiOrder } from '~/utils/api'

/*
 * Where the payment company sends the buyer back (and where a free order lands). The webhook usually
 * settles the order first; until it has, this page asks the API to check with the provider, a few
 * times, so the buyer sees their tickets without refreshing. `?cancelled=1`: they left the payment page.
 *
 * Opens for the signed-in owner and for whoever holds the order's key: a buyer without an account, on the
 * device they bought on or from a link in their email (`?key=`, kept on this device, then taken out of the
 * address). A paid order shows its tickets here too, and its two PDFs, the receipt and the tickets, are one tap away.
 */
definePageMeta({ layout: 'me' })
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const auth = useAuth()
const api = useTicketsApi()
const { confirm } = useConfirm()
const toast = useToast()
useHead(() => ({ title: `${t('order.title')} · Lykpass` }))

const id = String(route.params.id)
const order = ref<ApiOrder | null>(null)
const failed = ref('')
const checking = ref(false)
const gaveUp = ref(false)
const cancelledReturn = computed(() => route.query.cancelled === '1')
let timer: ReturnType<typeof setTimeout> | null = null
let tries = 0

const poll = async () => {
  if (!order.value || order.value.status !== 'PENDING' || cancelledReturn.value) return
  checking.value = true
  try { order.value = await api.refresh(id) } catch { /* the next try may get through */ }
  checking.value = false
  if (order.value?.status !== 'PENDING') return
  // Quick at first (most payments settle in seconds), then slower; after about two minutes, offer a button.
  tries++
  if (tries > 20) { gaveUp.value = true; return }
  timer = setTimeout(poll, tries < 6 ? 2000 : 5000)
}
const load = async () => {
  failed.value = ''
  try {
    order.value = await api.order(id)
    if (order.value.status === 'PENDING' && !cancelledReturn.value) await poll()
  } catch (e) { failed.value = isApiError(e) && e.message ? e.message : t('order.loadFailed') }
}
onMounted(async () => {
  // From an emailed link: keep the key on this device, and keep it out of the address bar and history.
  const key = typeof route.query.key === 'string' ? route.query.key : ''
  if (key) {
    rememberOrderKey(id, key)
    const { key: _drop, ...query } = route.query
    await router.replace({ query })
  }
  await auth.restore()
  await load()
})
const guest = computed(() => !auth.signedIn.value)
/** The button on top: on a phone it is the ticket someone wants in their hand, full screen; on a wide screen it is right below. */
const door = ref(false)
const toTickets = () => {
  if (upcoming.value && matchMedia('(max-width: 767px)').matches) door.value = true
  else document.getElementById('tickets')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
const loginTo = computed(() => localePath({ path: '/auth/login', query: { next: route.fullPath } }))
onBeforeUnmount(() => { if (timer) clearTimeout(timer) })

const checkAgain = async () => { gaveUp.value = false; tries = 0; await poll() }
const resume = () => { if (order.value?.payment?.url) window.location.assign(order.value.payment.url) }
const cancelling = ref(false)
const cancel = async () => {
  if (!order.value) return
  const ok = await confirm({ title: t('order.cancel.title'), body: t('order.cancel.body'), confirmLabel: t('order.cancel.confirm'), cancelLabel: t('order.cancel.keep'), tone: 'bad', icon: XCircle })
  if (!ok) return
  cancelling.value = true
  try {
    order.value = await api.cancel(order.value.id)
    toast.push(t('order.cancel.done'))
  } catch (e) {
    toast.push(isApiError(e) && e.message ? e.message : t('order.loadFailed'), { tone: 'bad' })
    try { order.value = await api.order(id) } catch { /* keep what we have */ }
  } finally { cancelling.value = false }
}

/* The PDFs (the receipt, the tickets): the API hands out a link good for a few minutes, so one is asked for on each tap. */
const fetching = ref<'receipt' | 'tickets' | ''>('')
const hasReceipt = computed(() => !!order.value?.paid_at && ['PAID', 'REFUNDING', 'REFUNDED'].includes(order.value.status))
const download = async (what: 'receipt' | 'tickets') => {
  if (!order.value || fetching.value) return
  fetching.value = what
  try {
    const link = await (what === 'receipt' ? api.receipt : api.ticketsPdf)(order.value.id)
    window.location.assign(link.url) // served as an attachment: the page stays where it is
  } catch (e) {
    toast.push(isApiError(e) && e.message ? e.message : t('order.loadFailed'), { tone: 'bad' })
  } finally { fetching.value = '' }
}
const signupTo = computed(() => order.value
  ? localePath({ path: '/auth/signup', query: { email: order.value.buyer_email, name: order.value.buyer_name, as: 'attendee', next: route.fullPath } })
  : '')

const FORMAT = { IN_PERSON: 'in-person', ONLINE: 'online', HYBRID: 'hybrid' } as const
const abs = useAbsoluteUrl()
const upcoming = computed(() => !!order.value && new Date(order.value.event.ends_at).getTime() > Date.now())
const calendarUrl = computed(() => {
  const o = order.value
  if (!o) return ''
  return googleCalendarUrl({ id: o.event.id, title: o.event.title, summary: '', status: 'scheduled', format: FORMAT[o.event.format], venue: o.event.venue, address: o.event.address, city: o.event.city, startsAt: o.event.starts_at, endsAt: o.event.ends_at, timezone: o.event.timezone }, abs(localePath(`/events/${o.event.slug}`)))
})
const directions = computed(() => {
  const e = order.value?.event
  return e && e.format !== 'ONLINE' && (e.venue || e.address || e.city) ? mapsUrl({ venue: e.venue, address: e.address, city: e.city, latitude: null, longitude: null, placeId: null }) : ''
})

const copyReference = async () => {
  if (!order.value) return
  try { await navigator.clipboard.writeText(order.value.reference); toast.push(t('booking.copied')) } catch { /* no clipboard: it is on screen */ }
}
const m = (minor: number) => money(minor, order.value?.currency ?? 'EUR')
const holdUntil = computed(() => (order.value?.payment?.expires_at ? fmtTime(order.value.payment.expires_at) : ''))
const refundNote = useRefundNote()
const off = computed(() => !!order.value && eventOff(order.value))
const state = computed(() => {
  const o = order.value
  if (!o) return null
  const note = refundNote(o)
  // Called off: that comes first whatever became of the order, then the money.
  if (off.value && note) return { icon: CalendarX2, tone: 'bg-bad-tint text-ink', title: t('event.off.title'), body: note.body, more: note.sent }
  switch (o.status) {
    case 'PAID': return { icon: CircleCheck, tone: 'bg-ok-tint text-ok', title: o.total ? t('order.paid.title') : t('order.paid.titleFree'), body: t('order.paid.body', { email: o.buyer_email }) }
    case 'PENDING': return cancelledReturn.value
      ? { icon: CreditCard, tone: 'bg-warn-tint text-warn', title: t('order.pending.leftTitle'), body: holdUntil.value ? t('order.pending.leftBody', { time: holdUntil.value }) : t('order.pending.leftBodyNoTime') }
      : { icon: Loader2, tone: 'bg-tint text-ink', title: t('order.pending.title'), body: t('order.pending.body') }
    case 'EXPIRED': return { icon: Clock, tone: 'bg-grp text-ink', title: t('order.expired.title'), body: t('order.expired.body') }
    case 'CANCELLED': return { icon: CircleX, tone: 'bg-grp text-ink', title: t('order.cancelled.title'), body: t('order.cancelled.body') }
    case 'REFUNDING': return { icon: RotateCcw, tone: 'bg-warn-tint text-warn', title: t('order.refunding.title'), body: note?.body ?? '' }
    case 'REFUNDED': return { icon: RotateCcw, tone: 'bg-grp text-ink', title: t('order.refunded.title'), body: note?.body ?? '', more: note?.sent }
  }
  return null
})
const when = computed(() => {
  const e = order.value?.event
  return e ? `${fmtDate(e.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, e.timezone)}, ${fmtTime(e.starts_at, e.timezone)} ${zoneLabel(e.timezone, e.starts_at)}` : ''
})
/** Followed from home, it also says the time on the buyer's own clock. */
const yourTime = computed(() => { const e = order.value?.event; return e && e.format !== 'IN_PERSON' ? fmtYourTime({ startsAt: e.starts_at, endsAt: e.ends_at, timezone: e.timezone }) : '' })
</script>

<template>
  <div class="mx-auto max-w-2xl px-4 pb-12 pt-5 sm:px-8 sm:pb-16 sm:pt-10">
    <div v-if="failed" class="mx-auto mt-6 max-w-md text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h1 class="mt-4 font-display text-2xl font-semibold">{{ t('order.notFound') }}</h1>
      <p class="mt-2 text-mute">{{ failed }}</p>
      <p v-if="guest" class="mt-3 text-sm text-mute">{{ t('guest.order.openHelp') }}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-2 max-sm:[&>*]:w-full">
        <template v-if="guest">
          <UiAppButton :to="loginTo"><LogIn class="h-4 w-4" aria-hidden /> {{ t('checkout.signIn.login') }}</UiAppButton>
          <UiAppButton variant="outline" :to="localePath('/tickets')"><Search class="h-4 w-4" aria-hidden /> {{ t('guest.find.title') }}</UiAppButton>
        </template>
        <template v-else><UiAppButton @click="load">{{ t('common.retry') }}</UiAppButton><UiAppButton variant="outline" :to="localePath('/tickets')">{{ t('order.myTickets') }}</UiAppButton></template>
      </div>
    </div>

    <div v-else-if="!order || !state" class="space-y-4" aria-busy="true" :aria-label="t('order.loading')"><div class="skel h-40 rounded-panel" /><div class="skel h-64 rounded-panel" /></div>

    <template v-else>
      <!-- Where it stands. On a phone in two lines at the left, so the tickets are on the same screen. -->
      <section class="rounded-panel p-4 max-sm:grid max-sm:grid-cols-[2rem_minmax(0,1fr)] max-sm:gap-x-3 sm:p-8 sm:text-center" :class="state.tone" aria-live="polite">
        <component :is="state.icon" class="h-8 w-8 sm:mx-auto sm:h-10 sm:w-10" :class="order.status === 'PENDING' && !cancelledReturn && !off ? 'animate-spin motion-reduce:animate-none' : ''" :stroke-width="1.5" aria-hidden />
        <h1 class="self-center font-display text-[1.75rem] font-semibold leading-none [overflow-wrap:anywhere] sm:mt-3 sm:text-4xl sm:leading-tight">{{ state.title }}</h1>
        <p class="mt-2 max-w-md text-sm [overflow-wrap:anywhere] max-sm:col-span-full sm:mx-auto">{{ state.body }}</p>
        <p v-if="state.more" class="mt-2 max-w-md text-sm max-sm:col-span-full sm:mx-auto">{{ state.more }}</p>
        <div class="mt-4 flex flex-wrap justify-center gap-2 empty:hidden max-sm:col-span-full max-sm:[&>*]:w-full sm:mt-5">
          <UiAppButton v-if="order.status === 'PAID' && order.tickets.length && !off" size="lg" @click="toTickets"><Ticket class="h-4 w-4" aria-hidden /> {{ t('order.showTickets', order.quantity) }}</UiAppButton>
          <UiAppButton v-if="hasReceipt" variant="outline" size="lg" :class="order.status === 'PAID' && !off ? 'max-sm:!hidden' : ''" :disabled="!!fetching" @click="download('receipt')"><Download class="h-4 w-4" aria-hidden /> {{ fetching === 'receipt' ? t('guest.order.receiptPreparing') : t('guest.order.receipt') }}</UiAppButton>
          <template v-if="order.status === 'PENDING' && !off">
            <UiAppButton v-if="order.payment?.url && (cancelledReturn || gaveUp)" size="lg" @click="resume"><CreditCard class="h-4 w-4" aria-hidden /> {{ t('order.pending.resume') }}</UiAppButton>
            <UiAppButton v-if="gaveUp" variant="outline" size="lg" :disabled="checking" @click="checkAgain">{{ t('order.pending.checkAgain') }}</UiAppButton>
            <UiAppButton v-if="cancelledReturn || gaveUp" variant="ghost" size="lg" :disabled="cancelling" @click="cancel">{{ t('order.cancel.action') }}</UiAppButton>
          </template>
          <UiAppButton v-if="off" :to="localePath('/events')" size="lg">{{ t('event.closed.next') }}</UiAppButton>
          <UiAppButton v-else-if="['EXPIRED', 'CANCELLED'].includes(order.status)" :to="localePath(`/events/${order.event.slug}`)" size="lg">{{ t('order.tryAgain') }}</UiAppButton>
        </div>
      </section>

      <!-- The tickets, as at the door: here for everyone, so a buyer without an account has them too. -->
      <section v-if="order.status === 'PAID' && order.tickets.length && !off" id="tickets" class="mt-4 scroll-mt-24 rounded-panel sm:mt-6 bg-surface shadow-soft ring-1 ring-line md:grid md:grid-cols-[minmax(0,1fr)_17rem]" aria-labelledby="tk-h">
        <div class="min-w-0 p-4 sm:p-6">
          <h2 id="tk-h" class="font-display text-[1.75rem] sm:text-3xl font-semibold leading-none">{{ t('guest.order.tickets', order.tickets.length) }}</h2>
          <p class="mt-2 text-sm text-mute sm:mt-3">{{ guest ? t('guest.order.ticketsBodyGuest', { email: order.buyer_email }) : t('guest.order.ticketsBody') }}</p>
          <p v-if="upcoming" class="mt-3 flex items-start gap-2 text-sm text-mute max-md:hidden"><Sun class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('tickets.brightness') }}</p>
          <div v-if="upcoming" class="mt-4 flex gap-2 sm:mt-5 sm:flex-wrap max-sm:[&>*]:flex-1 max-sm:[&>*]:px-2">
            <UiAppButton variant="outline" :to="calendarUrl" target="_blank"><CalendarPlus class="h-4 w-4 shrink-0" aria-hidden /> <span class="sm:hidden">{{ t('me.home.short.calendar') }}</span><span class="max-sm:hidden">{{ t('tickets.addToCalendar') }}</span></UiAppButton>
            <UiAppButton v-if="directions" variant="outline" :to="directions" target="_blank"><MapPin class="h-4 w-4 shrink-0" aria-hidden /> <span class="sm:hidden">{{ t('me.home.short.directions') }}</span><span class="max-sm:hidden">{{ t('tickets.directions') }}</span></UiAppButton>
          </div>
          <div class="mt-2 flex flex-wrap items-center gap-x-5 sm:mt-4">
            <button type="button" class="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand-ink underline-offset-4 hover:underline disabled:opacity-60" :disabled="!!fetching" @click="download('tickets')"><Download class="h-4 w-4 shrink-0" aria-hidden /> {{ fetching === 'tickets' ? t('guest.order.receiptPreparing') : t('guest.order.ticketsPdf') }}</button>
            <NuxtLink v-if="!guest" :to="localePath({ path: '/tickets', query: { order: order.id } })" class="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('order.myTickets') }}</NuxtLink>
          </div>
        </div>
        <TicketStub :order="order" :editable="upcoming" />
        <TicketDoor v-model:open="door" :event="order.event" :tickets="order.tickets" />
      </section>

      <!-- Bought without an account: an account keeps every ticket together; this order joins it. -->
      <section v-if="guest && order.status === 'PAID' && !off" class="mt-4 flex flex-col gap-4 rounded-panel bg-ink p-4 text-paper sm:mt-6 sm:flex-row sm:items-center sm:p-6" aria-labelledby="ac-h">
        <span class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-paper/10 text-brand"><UserPlus class="h-5 w-5" aria-hidden /></span>
        <div class="min-w-0 flex-1">
          <h2 id="ac-h" class="font-display text-2xl font-semibold leading-tight">{{ t('guest.order.accountTitle') }}</h2>
          <p class="mt-1 text-sm opacity-80 [overflow-wrap:anywhere]">{{ t('guest.order.accountBody', { email: order.buyer_email }) }}</p>
        </div>
        <UiAppButton :to="signupTo" class="shrink-0 max-sm:w-full">{{ t('guest.order.accountCta') }}</UiAppButton>
      </section>

      <!-- The receipt: what was bought, from whom, and what it cost. -->
      <section class="mt-4 rounded-panel bg-surface shadow-soft ring-1 ring-line sm:mt-6" aria-labelledby="rc-h">
        <div class="flex items-start gap-3.5 p-4 sm:gap-4 sm:p-6">
          <img :src="order.event.image_url || DEFAULT_COVER" alt="" class="h-16 w-16 shrink-0 rounded-card object-cover sm:h-20 sm:w-20" />
          <div class="min-w-0">
            <h2 id="rc-h" class="font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]"><NuxtLink :to="localePath(`/events/${order.event.slug}`)" class="underline-offset-4 hover:underline">{{ order.event.title }}</NuxtLink></h2>
            <p class="mt-1 text-sm text-mute">{{ when }}</p>
            <p v-if="yourTime" class="mt-0.5 text-sm text-mute">{{ t('event.details.yourTime', { when: yourTime }) }}</p>
            <p v-if="order.event.venue || order.event.city" class="text-sm text-mute [overflow-wrap:anywhere]">{{ [order.event.venue, order.event.city].filter(Boolean).join(', ') }}</p>
          </div>
        </div>
        <dl class="grid grid-cols-2 gap-4 border-t border-line px-4 py-4 text-sm sm:px-6">
          <div class="min-w-0"><dt class="text-mute">{{ t('booking.id') }}</dt><dd class="mt-0.5 flex flex-wrap items-center gap-x-2"><span class="font-mono text-lg font-semibold tracking-wide">{{ order.reference }}</span><button type="button" class="-my-2 grid h-11 w-11 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink sm:-my-1 sm:h-10 sm:w-10" :aria-label="t('booking.copy')" @click="copyReference"><Copy class="h-4 w-4" aria-hidden /></button></dd></div>
          <div v-if="order.receipt_number" class="min-w-0"><dt class="text-mute">{{ t('guest.order.receiptNumber') }}</dt><dd class="mt-0.5 font-mono font-medium">{{ order.receipt_number }}</dd></div>
          <div class="min-w-0"><dt class="text-mute">{{ t('order.seller') }}</dt><dd class="mt-0.5 font-medium [overflow-wrap:anywhere]">{{ order.event.organizer_name }}</dd></div>
          <div class="min-w-0"><dt class="text-mute">{{ t('order.placed') }}</dt><dd class="mt-0.5">{{ fmtDate(order.created_at, { day: 'numeric', month: 'short', year: 'numeric' }) }}, {{ fmtTime(order.created_at) }}</dd></div>
          <div class="min-w-0"><dt class="text-mute">{{ t('order.name') }}</dt><dd class="mt-0.5 [overflow-wrap:anywhere]">{{ order.buyer_name }}</dd></div>
        </dl>
        <ul class="space-y-2 border-t border-line px-4 py-4 text-sm sm:px-6">
          <li v-for="l in order.lines" :key="l.tier_id ?? l.name" class="flex justify-between gap-3"><span class="min-w-0 [overflow-wrap:anywhere]">{{ l.quantity }} × {{ l.name }}</span><span class="tabular shrink-0">{{ l.unit_price ? m(l.unit_price * l.quantity) : t('common.free') }}</span></li>
          <li v-if="order.discount" class="flex justify-between gap-3 font-medium text-ok"><span class="min-w-0 [overflow-wrap:anywhere]">{{ t('coupons.discount') }}<span v-if="order.coupon_code" class="ml-1.5 font-mono text-xs">{{ order.coupon_code }}</span></span><span class="tabular shrink-0">−{{ m(order.discount) }}</span></li>
          <li v-if="order.fee" class="flex justify-between gap-3 text-mute"><span class="min-w-0">{{ t('checkout.summary.fee') }}<span class="block text-xs">{{ t('checkout.summary.feeVat', { vat: m(order.fee_tax), rate: fmtNumber(order.tax_percent) }) }}</span></span><span class="tabular shrink-0">{{ m(order.fee) }}</span></li>
          <li class="flex items-baseline justify-between gap-3 border-t border-line pt-3"><span class="font-medium">{{ order.paid_at ? t('order.total') : t('checkout.summary.total', { n: order.quantity }) }}</span><span class="tabular font-display text-2xl font-semibold">{{ order.total ? m(order.total) : t('common.free') }}</span></li>
        </ul>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-4 max-sm:pb-2 sm:px-6">
          <p class="flex min-w-0 flex-1 basis-60 items-start gap-2 text-xs text-mute"><ReceiptText class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ hasReceipt ? t('guest.order.receiptNote', { email: order.buyer_email }) : t('order.receiptNote') }}</p>
          <button v-if="hasReceipt" type="button" class="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-ink sm:min-h-10 underline-offset-4 hover:underline disabled:opacity-60" :disabled="!!fetching" @click="download('receipt')"><Download class="h-4 w-4" aria-hidden /> {{ t('guest.order.receiptPdf') }}</button>
        </div>
      </section>
    </template>
  </div>
</template>
