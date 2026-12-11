<script setup lang="ts">
import { CircleCheck, CircleX, Clock, CreditCard, Loader2, ReceiptText, RotateCcw, Ticket, XCircle } from 'lucide-vue-next'
import type { ApiOrder } from '~/utils/api'

/*
 * Where the payment company sends the buyer back (and where a free order lands). The webhook usually
 * settles the order first; until it has, this page asks the API to check with the provider, a few
 * times, so the buyer sees their tickets without refreshing. `?cancelled=1`: they left the payment page.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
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
  await auth.restore()
  if (!auth.signedIn.value) { await navigateTo(localePath({ path: '/auth/login', query: { next: route.fullPath } }), { replace: true }); return }
  await load()
})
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

const m = (minor: number) => money(minor, order.value?.currency ?? 'EUR')
const holdUntil = computed(() => (order.value?.payment?.expires_at ? fmtTime(order.value.payment.expires_at) : ''))
const state = computed(() => {
  const o = order.value
  if (!o) return null
  switch (o.status) {
    case 'PAID': return { icon: CircleCheck, tone: 'bg-ok-tint text-ok', title: o.total ? t('order.paid.title') : t('order.paid.titleFree'), body: t('order.paid.body', { email: o.buyer_email }) }
    case 'PENDING': return cancelledReturn.value
      ? { icon: CreditCard, tone: 'bg-warn-tint text-warn', title: t('order.pending.leftTitle'), body: holdUntil.value ? t('order.pending.leftBody', { time: holdUntil.value }) : t('order.pending.leftBodyNoTime') }
      : { icon: Loader2, tone: 'bg-tint text-ink', title: t('order.pending.title'), body: t('order.pending.body') }
    case 'EXPIRED': return { icon: Clock, tone: 'bg-grp text-ink', title: t('order.expired.title'), body: t('order.expired.body') }
    case 'CANCELLED': return { icon: CircleX, tone: 'bg-grp text-ink', title: t('order.cancelled.title'), body: t('order.cancelled.body') }
    case 'REFUNDING': return { icon: RotateCcw, tone: 'bg-warn-tint text-warn', title: t('order.refunding.title'), body: t(`order.reason.${o.refund_reason ?? 'ORGANIZER'}`) }
    case 'REFUNDED': return { icon: RotateCcw, tone: 'bg-grp text-ink', title: t('order.refunded.title'), body: t(`order.reason.${o.refund_reason ?? 'ORGANIZER'}`) }
  }
  return null
})
const when = computed(() => {
  const e = order.value?.event
  return e ? `${fmtDate(e.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, e.timezone)}, ${fmtTime(e.starts_at, e.timezone)} ${zoneLabel(e.timezone, e.starts_at)}` : ''
})
</script>

<template>
  <div class="mx-auto max-w-2xl px-5 pb-16 pt-10 sm:px-8">
    <div v-if="failed" class="mx-auto mt-6 max-w-md text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h1 class="mt-4 font-display text-2xl font-semibold">{{ t('order.notFound') }}</h1>
      <p class="mt-2 text-mute">{{ failed }}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-2"><UiAppButton @click="load">{{ t('common.retry') }}</UiAppButton><UiAppButton variant="outline" :to="localePath('/tickets')">{{ t('order.myTickets') }}</UiAppButton></div>
    </div>

    <div v-else-if="!order || !state" class="space-y-4" aria-busy="true" :aria-label="t('order.loading')"><div class="skel h-40 rounded-panel" /><div class="skel h-64 rounded-panel" /></div>

    <template v-else>
      <section class="rounded-panel p-6 text-center sm:p-8" :class="state.tone" aria-live="polite">
        <component :is="state.icon" class="mx-auto h-10 w-10" :class="order.status === 'PENDING' && !cancelledReturn ? 'animate-spin motion-reduce:animate-none' : ''" :stroke-width="1.5" aria-hidden />
        <h1 class="mt-3 font-display text-3xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-4xl">{{ state.title }}</h1>
        <p class="mx-auto mt-2 max-w-md text-sm opacity-90 [overflow-wrap:anywhere]">{{ state.body }}</p>
        <div class="mt-5 flex flex-wrap justify-center gap-2 max-sm:[&>*]:w-full">
          <UiAppButton v-if="order.status === 'PAID'" :to="localePath({ path: '/tickets', query: { order: order.id } })" size="lg"><Ticket class="h-4 w-4" aria-hidden /> {{ t('order.showTickets', order.quantity) }}</UiAppButton>
          <template v-if="order.status === 'PENDING'">
            <UiAppButton v-if="order.payment?.url && (cancelledReturn || gaveUp)" size="lg" @click="resume"><CreditCard class="h-4 w-4" aria-hidden /> {{ t('order.pending.resume') }}</UiAppButton>
            <UiAppButton v-if="gaveUp" variant="outline" size="lg" :disabled="checking" @click="checkAgain">{{ t('order.pending.checkAgain') }}</UiAppButton>
            <UiAppButton v-if="cancelledReturn || gaveUp" variant="ghost" size="lg" :disabled="cancelling" @click="cancel">{{ t('order.cancel.action') }}</UiAppButton>
          </template>
          <UiAppButton v-if="['EXPIRED', 'CANCELLED'].includes(order.status)" :to="localePath(`/events/${order.event.slug}`)" size="lg">{{ t('order.tryAgain') }}</UiAppButton>
        </div>
      </section>

      <!-- The receipt: what was bought, from whom, and what it cost. -->
      <section class="mt-6 rounded-panel bg-surface shadow-soft ring-1 ring-line" aria-labelledby="rc-h">
        <div class="flex items-start gap-4 p-5 sm:p-6">
          <img :src="order.event.image_url || DEFAULT_COVER" alt="" class="h-16 w-16 shrink-0 rounded-card object-cover sm:h-20 sm:w-20" />
          <div class="min-w-0">
            <h2 id="rc-h" class="font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]"><NuxtLink :to="localePath(`/events/${order.event.slug}`)" class="underline-offset-4 hover:underline">{{ order.event.title }}</NuxtLink></h2>
            <p class="meta mt-1">{{ when }}</p>
            <p v-if="order.event.venue || order.event.city" class="text-sm text-mute [overflow-wrap:anywhere]">{{ [order.event.venue, order.event.city].filter(Boolean).join(', ') }}</p>
          </div>
        </div>
        <dl class="grid grid-cols-2 gap-4 border-t border-line px-5 py-4 text-sm sm:px-6">
          <div class="min-w-0"><dt class="text-mute">{{ t('order.reference') }}</dt><dd class="mt-0.5 font-mono font-medium">{{ order.reference }}</dd></div>
          <div class="min-w-0"><dt class="text-mute">{{ t('order.seller') }}</dt><dd class="mt-0.5 font-medium [overflow-wrap:anywhere]">{{ order.event.organizer_name }}</dd></div>
          <div class="min-w-0"><dt class="text-mute">{{ t('order.placed') }}</dt><dd class="mt-0.5">{{ fmtDate(order.created_at, { day: 'numeric', month: 'short', year: 'numeric' }) }}, {{ fmtTime(order.created_at) }}</dd></div>
          <div class="min-w-0"><dt class="text-mute">{{ t('order.name') }}</dt><dd class="mt-0.5 [overflow-wrap:anywhere]">{{ order.buyer_name }}</dd></div>
        </dl>
        <ul class="space-y-2 border-t border-line px-5 py-4 text-sm sm:px-6">
          <li v-for="l in order.lines" :key="l.tier_id ?? l.name" class="flex justify-between gap-3"><span class="min-w-0 [overflow-wrap:anywhere]">{{ l.quantity }} × {{ l.name }}</span><span class="tabular shrink-0">{{ l.unit_price ? m(l.unit_price * l.quantity) : t('common.free') }}</span></li>
          <li v-if="order.fee" class="flex justify-between gap-3 text-mute"><span class="min-w-0">{{ t('checkout.summary.fee') }}<span class="block text-xs">{{ t('checkout.summary.feeVat', { vat: m(order.fee_tax), rate: fmtNumber(order.tax_percent) }) }}</span></span><span class="tabular shrink-0">{{ m(order.fee) }}</span></li>
          <li class="flex items-baseline justify-between gap-3 border-t border-line pt-3"><span class="font-medium">{{ t('order.total') }}</span><span class="tabular font-display text-2xl font-semibold">{{ order.total ? m(order.total) : t('common.free') }}</span></li>
        </ul>
        <p class="flex items-start gap-2 border-t border-line px-5 py-4 text-xs text-mute sm:px-6"><ReceiptText class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('order.receiptNote') }}</p>
      </section>
    </template>
  </div>
</template>
