<script setup lang="ts">
import { CalendarPlus, ChevronLeft, ChevronRight, CircleCheck, CreditCard, LogIn, MapPin, MessageCircle, Pencil, ReceiptText, Sun, X } from 'lucide-vue-next'
import type { ApiOrder, ApiTicket } from '~/utils/api'

/*
 * My tickets: every order of the signed-in account, from the API. A paid order shows each of its tickets as a
 * pass with its QR code (`LYK1:<code>`, what the door scans). Checkouts still open can be paid or given up;
 * refunds show where they stand. Five orders a page, the page in the address.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
useHead(() => ({ title: `${t('tickets.title')} · Lykpass` }))
const auth = useAuth()
const api = useTicketsApi()
const toast = useToast()
const { confirm } = useConfirm()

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

/* One pass at a time per order: the stub pages through its tickets. */
const pick = reactive<Record<string, number>>({})
const current = (o: ApiOrder) => o.tickets[Math.min(pick[o.id] ?? 0, Math.max(0, o.tickets.length - 1))]
const page = (o: ApiOrder, d: number) => { pick[o.id] = ((pick[o.id] ?? 0) + d + o.tickets.length) % o.tickets.length }

/* Whose name is on a ticket: the buyer can change it until it is scanned. */
const editing = ref<{ order: ApiOrder; ticket: ApiTicket } | null>(null)
const newName = ref('')
const nameErr = ref('')
const saving = ref(false)
const openRename = (order: ApiOrder, ticket: ApiTicket) => { editing.value = { order, ticket }; newName.value = ticket.holder_name; nameErr.value = '' }
const saveName = async () => {
  const e = editing.value
  if (!e) return
  if (newName.value.trim().split(/\s+/).filter(Boolean).length < 2) { nameErr.value = t('checkout.err.name'); return }
  saving.value = true
  try {
    const updated = await api.renameTicket(e.ticket.id, newName.value.trim())
    Object.assign(e.ticket, updated)
    editing.value = null
    toast.push(t('tickets.rename.done'))
  } catch (err) { nameErr.value = isApiError(err) && err.message ? err.message : t('tickets.rename.failed') } finally { saving.value = false }
}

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
const FORMAT = { IN_PERSON: 'in-person', ONLINE: 'online', HYBRID: 'hybrid' } as const
const abs = useAbsoluteUrl()
const calendarUrl = (o: ApiOrder) => googleCalendarUrl({ id: o.event.id, title: o.event.title, summary: '', status: 'scheduled', format: FORMAT[o.event.format], venue: o.event.venue, address: o.event.address, city: o.event.city, startsAt: o.event.starts_at, endsAt: o.event.ends_at, timezone: o.event.timezone }, abs(localePath(`/events/${o.event.slug}`)))
const directions = (o: ApiOrder) => (o.event.format !== 'ONLINE' && (o.event.venue || o.event.address || o.event.city) ? mapsUrl({ venue: o.event.venue, address: o.event.address, city: o.event.city, latitude: null, longitude: null, placeId: null }) : '')
const loginTo = computed(() => localePath({ path: '/auth/login', query: { next: route.fullPath } }))
const inputCls = 'mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3.5 field-draw focus:outline-none'
</script>

<template>
  <div class="mx-auto max-w-[70rem] px-5 pb-16 pt-10 sm:px-8">
    <h1 class="border-b-2 border-ink pb-4 font-display text-4xl font-semibold [overflow-wrap:anywhere] min-[380px]:text-5xl sm:text-6xl">{{ t('tickets.title') }}</h1>

    <div v-if="ready && !auth.signedIn.value" class="mx-auto mt-12 max-w-md text-center">
      <span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-tint text-brand-ink"><LogIn class="h-6 w-6" aria-hidden /></span>
      <h2 class="mt-4 font-display text-2xl font-semibold">{{ t('tickets.signIn.title') }}</h2>
      <p class="mt-2 text-mute">{{ t('tickets.signIn.body') }}</p>
      <UiAppButton :to="loginTo" class="mt-6">{{ t('tickets.signIn.cta') }}</UiAppButton>
    </div>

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
      <p v-if="tab === 'upcoming' && rows.length" class="mt-4 flex items-start gap-2 text-sm text-mute"><Sun class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('tickets.brightness') }}</p>
      <p v-if="!rows.length" class="mt-10 text-center text-mute">{{ tab === 'upcoming' ? t('tickets.noneUpcoming') : t('tickets.nonePast') }}</p>

      <ul id="tickets-list" class="mt-6 scroll-mt-24 space-y-6">
        <li v-for="o in rows" :id="`o-${o.id}`" :key="o.id" class="relative scroll-mt-24 rounded-card bg-surface shadow-soft md:grid md:grid-cols-[minmax(0,1fr)_17rem]" :class="highlight === o.id ? 'ring-2 ring-brand' : 'ring-1 ring-line'">
          <div class="min-w-0 p-5 sm:p-8">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="ORDER_TONE[o.status]">{{ t(`tickets.status.${o.status}`) }}</span>
              <span v-if="o.event.status === 'CANCELLED'" class="rounded-tag bg-bad-tint px-2.5 py-1 text-xs font-semibold text-bad">{{ t('tickets.eventCancelled') }}</span>
              <span class="font-mono text-xs text-mute">{{ o.reference }}</span>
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

            <p v-if="o.status === 'REFUNDING' || o.status === 'REFUNDED'" class="mt-5 rounded-card bg-grp p-3.5 text-sm">{{ t(`order.reason.${o.refund_reason ?? 'ORGANIZER'}`) }}</p>
            <p v-else-if="o.status === 'PENDING'" class="mt-5 rounded-card bg-warn-tint p-3.5 text-sm text-warn">{{ o.payment?.expires_at ? t('order.pending.leftBody', { time: fmtTime(o.payment.expires_at) }) : t('order.pending.leftBodyNoTime') }}</p>

            <div class="mt-5 flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:whitespace-normal">
              <template v-if="o.status === 'PENDING'">
                <UiAppButton v-if="o.payment?.url" @click="pay(o)"><CreditCard class="h-4 w-4" aria-hidden /> {{ t('order.pending.resume') }}</UiAppButton>
                <UiAppButton variant="ghost" @click="cancel(o)">{{ t('order.cancel.action') }}</UiAppButton>
              </template>
              <template v-else-if="o.status === 'PAID' && tab === 'upcoming'">
                <UiAppButton variant="outline" :to="calendarUrl(o)" target="_blank"><CalendarPlus class="h-4 w-4" aria-hidden /> {{ t('tickets.addToCalendar') }}</UiAppButton>
                <UiAppButton v-if="directions(o)" variant="outline" :to="directions(o)" target="_blank"><MapPin class="h-4 w-4" aria-hidden /> {{ t('tickets.directions') }}</UiAppButton>
              </template>
              <UiAppButton variant="ghost" :to="localePath(`/orders/${o.id}`)"><ReceiptText class="h-4 w-4" aria-hidden /> {{ t('tickets.receipt') }}</UiAppButton>
              <UiAppButton variant="ghost" :to="localePath('/support')"><MessageCircle class="h-4 w-4" aria-hidden /> {{ t('tickets.askSupport') }}</UiAppButton>
            </div>
            <details v-if="o.status === 'PAID'" class="mt-4 text-sm">
              <summary class="cursor-pointer py-2 font-medium text-mute hover:text-ink">{{ t('tickets.refundPolicy') }}</summary>
              <p class="whitespace-pre-line text-mute [overflow-wrap:anywhere]">{{ o.event.refund_policy || t('checkout.refund.none') }}</p>
              <p class="mt-2 text-xs text-mute">{{ t('tickets.refundHow') }}</p>
            </details>
          </div>

          <!-- The stub: one ticket at a time, the part that is scanned at the door. -->
          <div class="relative flex flex-col items-center justify-center gap-3 border-t-[1.5px] border-dashed border-line p-6 md:border-l-[1.5px] md:border-t-0">
            <span class="ticket-notch ticket-notch-l -top-[8px] md:hidden" aria-hidden="true" /><span class="ticket-notch ticket-notch-r -top-[8px] md:hidden" aria-hidden="true" />
            <span class="ticket-notch ticket-notch-t -left-[8px] hidden md:block" aria-hidden="true" /><span class="ticket-notch ticket-notch-b -left-[8px] hidden md:block" aria-hidden="true" />
            <template v-if="current(o)">
              <div class="relative h-56 w-56 max-w-full rounded-ctl bg-white p-2 ring-1 ring-line sm:h-48 sm:w-48">
                <TicketQr v-if="current(o)!.code" :value="ticketQrText(current(o)!.code!)" :label="t('tickets.qrFor', { name: current(o)!.holder_name })" />
                <div v-else class="grid h-full w-full place-items-center rounded bg-grp p-4 text-center text-sm text-mute">{{ o.status === 'PENDING' ? t('tickets.qrAfterPayment') : t('tickets.qrVoid') }}</div>
                <span v-if="current(o)!.checked_in_at" class="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded bg-ok px-2 py-1 text-xs font-semibold text-white"><CircleCheck class="h-3.5 w-3.5" aria-hidden /> {{ t('tickets.scannedAt', { time: fmtTime(current(o)!.checked_in_at!, o.event.timezone) }) }}</span>
              </div>
              <div class="w-full text-center">
                <p class="text-sm font-semibold [overflow-wrap:anywhere]">{{ current(o)!.holder_name }}</p>
                <p class="text-xs text-mute">{{ current(o)!.tier_name }}<template v-if="current(o)!.admits > 1"> · {{ t('tickets.people', current(o)!.admits) }}</template></p>
                <p v-if="current(o)!.code" class="mt-1 font-mono text-xs tracking-wider text-mute">{{ groupCode(current(o)!.code!) }}</p>
                <button v-if="o.status === 'PAID' && tab === 'upcoming' && !current(o)!.checked_in_at" type="button" class="mt-1 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-brand-ink underline-offset-4 hover:underline" @click="openRename(o, current(o)!)"><Pencil class="h-3.5 w-3.5" aria-hidden /> {{ t('tickets.changeHolder') }}</button>
              </div>
              <div v-if="o.tickets.length > 1" class="flex items-center gap-2">
                <button type="button" class="grid h-10 w-10 place-items-center rounded-full bg-tint hover:bg-tint-2" :aria-label="t('tickets.prev')" @click="page(o, -1)"><ChevronLeft class="h-4 w-4" aria-hidden /></button>
                <span class="tabular min-w-20 text-center text-sm text-mute" aria-live="polite">{{ t('tickets.nOfM', { n: (pick[o.id] ?? 0) + 1, m: o.tickets.length }) }}</span>
                <button type="button" class="grid h-10 w-10 place-items-center rounded-full bg-tint hover:bg-tint-2" :aria-label="t('tickets.next')" @click="page(o, 1)"><ChevronRight class="h-4 w-4" aria-hidden /></button>
              </div>
            </template>
            <p v-else class="text-center text-sm text-mute">{{ t('tickets.qrAfterPayment') }}</p>
          </div>
        </li>
      </ul>
      <UiPager :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="rows.length" :busy="list.turning.value" scroll-to="tickets-list" @update:model-value="list.go" />
    </template>

    <Teleport to="body">
      <div v-if="editing" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="rn-h" @click.self="editing = null" @keydown.esc="editing = null">
        <form class="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:rounded-panel sm:p-6" @submit.prevent="saveName">
          <div class="flex items-start justify-between gap-3"><h2 id="rn-h" class="font-display text-2xl font-semibold">{{ t('tickets.rename.title') }}</h2><button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2" :aria-label="t('common.close')" @click="editing = null"><X class="h-4 w-4" aria-hidden /></button></div>
          <p class="mt-2 text-sm text-mute">{{ t('tickets.rename.body') }}</p>
          <label for="rn" class="mt-4 block text-sm font-medium">{{ t('checkout.fullName') }}</label>
          <input id="rn" v-model="newName" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="160" :class="inputCls" :aria-invalid="!!nameErr" />
          <p v-if="nameErr" class="mt-2 text-sm text-bad" role="alert">{{ nameErr }}</p>
          <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="editing = null">{{ t('common.cancel') }}</UiAppButton><UiAppButton type="submit" block :disabled="saving">{{ t('tickets.rename.save') }}</UiAppButton></div>
        </form>
      </div>
    </Teleport>
  </div>
</template>
