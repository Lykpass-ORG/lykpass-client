<script setup lang="ts">
import { Ban, CircleCheck, Download, Keyboard, LoaderCircle, RotateCcw, ScanLine, Search, ShieldX, TicketPercent, TriangleAlert, Undo2, X } from 'lucide-vue-next'
import type { ApiAttendee, ApiEventSales, ApiOrganizerOrder } from '~/utils/api'

/*
 * The door and the guest list, from the API. Pick an event; see who is coming and who is in; scan tickets with
 * the phone's camera (or type a code). The API checks every ticket and lets each one in once, even with
 * several phones at the door. Owners and managers also see the orders, and owners can refund one.
 */
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.attendees.title')} · Lykpass` }))
const route = useRoute()
const router = useRouter()
const api = useTicketsApi()
const toast = useToast()
const { confirm } = useConfirm()
const { role, can } = useOrgRole()
const canManage = computed(() => role.value !== 'door')
const canRefund = computed(() => can('orders.refund'))

const { slug, ev, pick, status: chosen, retry: retryChosen } = useChosenEvent()
const tab = ref<'guests' | 'orders'>(route.query.tab === 'orders' ? 'orders' : 'guests')

/* Counts */
const sales = ref<ApiEventSales | null>(null)
const loadSales = async () => { if (ev.value) try { sales.value = await api.sales(ev.value.id) } catch { /* the list still works */ } }

/* The guest list and the orders: searched by the API (names, emails, booking IDs, ticket codes), a page at a time. */
const q = ref('')
let askedFor = '' // the words the list on screen was read for
const status = ref<'all' | 'in' | 'out'>('all')
const statusOptions = computed(() => [{ value: 'all', label: t('org.attendees.anyStatus') }, { value: 'in', label: t('org.attendees.checkedIn') }, { value: 'out', label: t('org.attendees.notCheckedIn') }])
const guests = ref<ApiAttendee[]>([])
const guestCursor = ref<string | null>(null)
const guestMore = ref(false)
const loading = ref(false)
const failed = ref(false)
let asked = 0
const loadGuests = async (next = false) => {
  if (!ev.value) { guests.value = []; return }
  const mine = ++asked
  askedFor = q.value.trim()
  loading.value = true
  failed.value = false
  try {
    const page = await api.attendees(ev.value.id, { q: askedFor || undefined, checkedIn: status.value === 'all' ? null : status.value === 'in', cursor: next ? guestCursor.value : null })
    if (mine !== asked) return
    guests.value = next ? [...guests.value, ...page.items] : page.items
    guestCursor.value = page.pagination?.next_cursor ?? null
    guestMore.value = !!page.pagination?.has_more
  } catch { if (mine === asked) failed.value = true } finally { if (mine === asked) loading.value = false }
}

/* Orders (owners and managers) */
const orders = ref<ApiOrganizerOrder[]>([])
const orderCursor = ref<string | null>(null)
const orderMore = ref(false)
const loadOrders = async (next = false) => {
  if (!ev.value || !canManage.value) return
  const mine = ++asked
  askedFor = q.value.trim()
  loading.value = true
  failed.value = false
  try {
    const page = await api.eventOrders(ev.value.id, { q: askedFor || undefined, cursor: next ? orderCursor.value : null })
    if (mine !== asked) return
    orders.value = next ? [...orders.value, ...page.items] : page.items
    orderCursor.value = page.pagination?.next_cursor ?? null
    orderMore.value = !!page.pagination?.has_more
  } catch { if (mine === asked) failed.value = true } finally { if (mine === asked) loading.value = false }
}
let typing: ReturnType<typeof setTimeout> | undefined
const reload = () => { clearTimeout(typing); return tab.value === 'orders' ? loadOrders() : loadGuests() }
// From the first letter the list is out of date: it fades, and an answer still on its way for other words is dropped.
watch(q, (v) => {
  clearTimeout(typing)
  if (!ev.value || (v.trim() === askedFor && !loading.value)) return
  asked++
  loading.value = true
  typing = setTimeout(reload, 250)
})
onBeforeUnmount(() => { clearTimeout(typing); asked++ })
watch([status, tab], reload)
watch(() => ev.value?.id, () => { q.value = ''; askedFor = ''; sales.value = null; guests.value = []; orders.value = []; void loadSales(); void reload() }, { immediate: true })
watch(tab, (k) => { if (route.query.tab !== k) void router.replace({ query: { ...route.query, tab: k === 'orders' ? 'orders' : undefined } }) })

const people = computed(() => sales.value?.admits ?? 0)
const inside = computed(() => sales.value?.checked_in_admits ?? 0)
const pct = computed(() => (people.value ? Math.round((inside.value / people.value) * 100) : 0))
const cur = computed(() => sales.value?.currency ?? ev.value?.currency ?? 'EUR')

/* Checking someone in by hand, and undoing a mistake. */
const busy = ref<string | null>(null)
const replaceGuest = (a: ApiAttendee) => { const i = guests.value.findIndex((g) => g.ticket_id === a.ticket_id); if (i >= 0) guests.value[i] = a }
const checkIn = async (a: ApiAttendee) => {
  if (!ev.value) return
  busy.value = a.ticket_id
  try {
    const r = await api.checkInTicket(ev.value.id, a.ticket_id)
    replaceGuest(r.attendee); sales.value = r.sales
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('door.failed'), { tone: 'bad' }); if (isApiError(e) && e.data) replaceGuest(e.data as ApiAttendee) } finally { busy.value = null }
}
const undo = async (a: ApiAttendee) => {
  if (!ev.value) return
  const ok = await confirm({ title: t('door.undo.title', { name: a.holder_name }), body: t('door.undo.body'), confirmLabel: t('door.undo.confirm'), icon: Undo2 })
  if (!ok) return
  busy.value = a.ticket_id
  try {
    const r = await api.undoCheckIn(ev.value.id, a.ticket_id)
    replaceGuest(r.attendee); sales.value = r.sales
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('door.failed'), { tone: 'bad' }) } finally { busy.value = null }
}

/* Refunds: all of an order, fee included. Owners only. */
const refund = async (o: ApiOrganizerOrder) => {
  if (!ev.value) return
  const ok = await confirm({ title: t('door.refund.title', { ref: o.reference }), body: t('door.refund.body', { amount: money(o.total, o.currency), name: o.buyer_name, n: o.quantity }, o.quantity), confirmLabel: t('door.refund.confirm'), tone: 'bad', icon: RotateCcw })
  if (!ok) return
  busy.value = o.id
  try {
    const updated = await api.refund(ev.value.id, o.id)
    const i = orders.value.findIndex((x) => x.id === o.id)
    if (i >= 0) orders.value[i] = updated
    toast.push(t('door.refund.done', { ref: o.reference }))
    void loadSales()
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('door.failed'), { tone: 'bad' }) } finally { busy.value = null }
}

/* The scanner: camera or typed code. Each answer is shown big enough to read at arm's length. */
type Result = { kind: 'ok' | 'already' | 'bad'; title: string; text: string; at: number }
const scanOpen = ref(false)
const typed = ref('')
const manual = ref(false)
const result = ref<Result | null>(null)
const history = ref<Result[]>([])
const checking = ref(false)
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* not on this device */ } }
const submitCode = async (raw: string) => {
  const code = raw.trim()
  if (!code || !ev.value || checking.value) return
  checking.value = true
  let r: Result
  try {
    const res = await api.checkIn(ev.value.id, code)
    sales.value = res.sales
    replaceGuest(res.attendee)
    const a = res.attendee
    r = { kind: 'ok', title: a.holder_name, text: [a.tier_name, a.admits > 1 ? t('door.admits', { n: a.admits }, a.admits) : '', a.reference].filter(Boolean).join(' · '), at: Date.now() }
    buzz(60)
  } catch (e) {
    if (isApiError(e) && e.code === 'TICKET_ALREADY_CHECKED_IN' && e.data) {
      const a = e.data as ApiAttendee
      r = { kind: 'already', title: t('door.already.title', { name: a.holder_name }), text: t('door.already.text', { time: a.checked_in_at ? fmtTime(a.checked_in_at, ev.value.timezone) : '' }), at: Date.now() }
    } else {
      r = { kind: 'bad', title: t('door.denied'), text: isApiError(e) && e.message ? e.message : t('door.failed'), at: Date.now() }
    }
    buzz([90, 60, 90])
  } finally { checking.value = false }
  result.value = r
  history.value = [r, ...history.value].slice(0, 8)
  typed.value = ''
}
const openScanner = () => { scanOpen.value = true; result.value = null; history.value = []; manual.value = false }
const closeScanner = () => { scanOpen.value = false; void loadGuests() }

/* Export: the whole guest list as a spreadsheet, read a page at a time. It holds personal data, so it says first what is in it. */
const exporting = ref(false)
const csv = async () => {
  if (!ev.value || exporting.value) return
  const sold = sales.value?.tickets // one row each; unknown when the counts didn't load
  const count = sold === undefined ? '' : t('door.export.count', { n: fmtNumber(sold), event: ev.value.title }, sold)
  const ok = await confirm({ title: t('door.export.title'), body: [count, sold === 0 ? '' : t('door.export.note')].filter(Boolean).join(' '), confirmLabel: t('door.export.confirm'), tone: 'neutral', icon: Download })
  if (!ok || !ev.value) return
  exporting.value = true
  try {
    const rows: ApiAttendee[] = []
    let cursor: string | null = null
    for (let i = 0; i < 200; i++) {
      const page = await api.attendees(ev.value.id, { cursor, limit: 100 })
      rows.push(...page.items)
      cursor = page.pagination?.next_cursor ?? null
      if (!page.pagination?.has_more || !cursor) break
    }
    const head = (['name', 'buyer', 'email', 'tier', 'admits', 'reference', 'checkedIn'] as const).map((k) => t(`door.csv.${k}`))
    const body = rows.map((r) => [r.holder_name, r.buyer_name, r.buyer_email, r.tier_name, r.admits, r.reference, r.checked_in_at ? new Date(r.checked_in_at).toISOString() : ''])
    // Cells starting with = + - @ are prefixed so a spreadsheet can't run them as formulas.
    const safe = (c: unknown) => { const v = String(c); return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v }
    const text = '﻿' + [head, ...body].map((r) => r.map((c) => `"${safe(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
    a.download = `${ev.value.slug}-guests.csv`; a.click(); URL.revokeObjectURL(a.href)
  } catch { toast.push(t('door.failed'), { tone: 'bad' }) } finally { exporting.value = false }
}
const inputCls = 'w-full min-w-0 rounded-card border border-line bg-paper px-3.5 py-3 text-base field-draw focus:outline-none'
</script>

<template>
  <div class="space-y-6">
    <header class="dash-in flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0"><h1 class="font-display text-4xl font-semibold">{{ t('org.attendees.title') }}</h1><p class="mt-1 text-mute">{{ t('door.intro') }}</p></div>
      <div class="flex w-full flex-wrap gap-2 sm:w-auto">
        <UiAppButton variant="night" size="lg" class="max-sm:w-full" :disabled="!ev" @click="openScanner"><ScanLine class="h-5 w-5" aria-hidden /> {{ t('door.scan') }}</UiAppButton>
        <UiAppButton v-if="canManage" variant="outline" size="lg" class="max-sm:w-full max-sm:whitespace-normal" :disabled="!ev || exporting" @click="csv"><Download class="h-4 w-4" aria-hidden /> {{ t('org.attendees.export') }}</UiAppButton>
      </div>
    </header>

    <div v-if="chosen === 'empty'" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
      <BrandBoris :size="64" class="mx-auto" />
      <p class="mt-3 font-display text-xl font-semibold">{{ t('door.noEvents') }}</p>
    </div>
    <div v-else-if="chosen === 'error'" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep" role="alert">
      <p class="font-display text-xl font-semibold">{{ t('auth.err.network') }}</p>
      <UiAppButton variant="soft" class="mt-4" @click="retryChosen">{{ t('common.retry') }}</UiAppButton>
    </div>

    <template v-else>
      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div class="min-w-0"><label for="evp" class="mb-1.5 block text-sm font-medium">{{ t('org.attendees.event') }}</label><OrgEventPicker id="evp" v-model="slug" :selected="ev" :label="t('org.attendees.event')" @pick="pick" /></div>
        <dl class="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <div class="min-w-0 rounded-card bg-grp px-2 py-2.5 sm:px-4"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('door.stats.in') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(inside) }}<span class="text-sm font-normal text-mute"> / {{ fmtNumber(people) }}</span></dd></div>
          <div class="min-w-0 rounded-card bg-grp px-2 py-2.5 sm:px-4"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('door.stats.tickets') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(sales?.tickets ?? 0) }}</dd></div>
          <template v-if="sales?.revenue != null">
            <div class="min-w-0 rounded-card bg-grp px-2 py-2.5 sm:px-4"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('door.stats.orders') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(sales.orders ?? 0) }}</dd></div>
            <div class="min-w-0 rounded-card bg-grp px-2 py-2.5 sm:px-4"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('door.stats.revenue') }}</dt><dd class="tabular truncate font-display text-xl font-semibold">{{ money(sales.revenue, cur) }}</dd></div>
          </template>
        </dl>
      </div>
      <div class="h-2 overflow-hidden rounded-tag bg-sep" role="progressbar" :aria-valuenow="pct" aria-valuemin="0" aria-valuemax="100" :aria-label="t('door.progress', { pct })"><div class="h-full bg-ok transition-[width] duration-500" :style="{ width: `${pct}%` }" /></div>

      <div class="rounded-card bg-surface p-3 ring-1 ring-sep sm:p-4">
        <div class="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div v-if="canManage" role="tablist" :aria-label="t('org.attendees.show')" class="flex shrink-0 rounded-card bg-tint p-1 sm:inline-flex sm:self-start xl:self-auto">
            <button v-for="k in (['guests', 'orders'] as const)" :key="k" type="button" role="tab" :aria-selected="tab === k" class="min-h-10 min-w-0 flex-1 rounded-ctl px-4 py-2 text-sm font-semibold transition-colors sm:flex-none" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ t(`door.tabs.${k}`) }}</button>
          </div>
          <div class="relative min-w-0 flex-1">
            <LoaderCircle v-if="loading && q.trim()" class="pointer-events-none absolute left-3.5 top-1/2 -mt-2 h-4 w-4 animate-spin text-mute" aria-hidden />
            <Search v-else class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
            <label for="att-q" class="sr-only">{{ t('org.attendees.search') }}</label>
            <input id="att-q" v-model="q" type="search" autocomplete="off" autocapitalize="off" enterkeyhint="search" maxlength="100" :placeholder="tab === 'orders' ? t('door.searchOrders') : t('door.searchGuests')" class="field-bare w-full rounded-card bg-tint py-3 pl-10 pr-11 text-base sm:text-sm [&::-webkit-search-cancel-button]:hidden" />
            <button v-if="q" type="button" class="absolute right-0.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full hover:bg-tint-2" :aria-label="t('org.attendees.clearSearch')" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
          </div>
          <div v-if="tab === 'guests'" class="xl:w-56"><UiAppSelect v-model="status" :options="statusOptions" :label="t('org.attendees.status')" size="sm" /></div>
        </div>
      </div>

      <div v-if="loading && !(tab === 'guests' ? guests.length : orders.length)" class="space-y-2" aria-busy="true" :aria-label="t('org.attendees.loading')"><div class="skel h-16 rounded-card" /><div class="skel h-16 rounded-card" /><div class="skel h-16 rounded-card" /></div>
      <div v-else-if="failed" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ t('door.loadFailed') }} <button type="button" class="font-semibold underline" @click="reload">{{ t('common.retry') }}</button></div>

      <!-- Guests -->
      <template v-else-if="tab === 'guests'">
        <div v-if="!guests.length" class="border-t border-sep py-12 text-center">
          <p class="font-display text-xl font-semibold">{{ q || status !== 'all' ? t('org.attendees.noMatch') : t('door.empty') }}</p>
          <p class="mx-auto mt-1 max-w-sm text-sm text-mute">{{ q || status !== 'all' ? t('org.attendees.noMatchText') : t('door.emptyText') }}</p>
        </div>
        <ul v-else class="divide-y divide-line overflow-hidden rounded-card bg-surface ring-1 ring-sep transition-opacity duration-200 motion-reduce:transition-none" :class="loading ? 'opacity-60' : ''" :aria-busy="loading || undefined">
          <li v-for="a in guests" :key="a.ticket_id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
            <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold" :class="a.checked_in_at ? 'bg-ok text-white' : 'bg-tint text-mute'" aria-hidden="true"><CircleCheck v-if="a.checked_in_at" class="h-5 w-5" /><template v-else>{{ a.holder_name.slice(0, 1).toUpperCase() }}</template></span>
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold">{{ a.holder_name }}</p>
              <p class="truncate text-sm text-mute">{{ a.tier_name }}<template v-if="a.admits > 1"> · {{ t('door.admits', { n: a.admits }, a.admits) }}</template> · <span class="font-mono">{{ a.reference }}</span><template v-if="canManage && a.buyer_name !== a.holder_name"> · {{ t('door.boughtBy', { name: a.buyer_name }) }}</template></p>
            </div>
            <div class="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:justify-end">
              <template v-if="a.checked_in_at">
                <span class="text-sm text-ok">{{ t('door.inAt', { time: fmtTime(a.checked_in_at, ev?.timezone) }) }}</span>
                <button type="button" class="min-h-10 rounded-ctl px-3 text-sm font-medium text-mute hover:bg-tint hover:text-ink disabled:opacity-40" :disabled="busy === a.ticket_id" @click="undo(a)">{{ t('door.undo.action') }}</button>
              </template>
              <UiAppButton v-else variant="soft" :disabled="busy === a.ticket_id" @click="checkIn(a)">{{ t('door.checkIn') }}</UiAppButton>
            </div>
          </li>
        </ul>
        <div v-if="guestMore" class="text-center"><UiAppButton variant="outline" :disabled="loading" @click="loadGuests(true)">{{ t('door.more') }}</UiAppButton></div>
      </template>

      <!-- Orders -->
      <template v-else>
        <div v-if="!orders.length" class="border-t border-sep py-12 text-center"><p class="font-display text-xl font-semibold">{{ q ? t('org.attendees.noMatch') : t('door.noOrders') }}</p></div>
        <ul v-else class="divide-y divide-line overflow-hidden rounded-card bg-surface ring-1 ring-sep transition-opacity duration-200 motion-reduce:transition-none" :class="loading ? 'opacity-60' : ''" :aria-busy="loading || undefined">
          <li v-for="o in orders" :key="o.id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
            <div class="min-w-0 flex-1">
              <p class="flex flex-wrap items-center gap-2"><span class="font-mono text-sm font-semibold">{{ o.reference }}</span><span class="rounded-tag px-2 py-0.5 text-xs font-semibold" :class="ORDER_TONE[o.status]">{{ t(`tickets.status.${o.status}`) }}</span><span v-if="o.coupon_code" class="inline-flex items-center gap-1 rounded-tag bg-tint px-2 py-0.5 text-xs font-semibold"><TicketPercent class="h-3.5 w-3.5" aria-hidden /> <span class="font-mono">{{ o.coupon_code }}</span> −{{ money(o.discount, o.currency) }}</span></p>
              <p class="truncate text-sm">{{ o.buyer_name }} <span class="text-mute">· {{ o.buyer_email }}</span></p>
              <p class="truncate text-xs text-mute">{{ o.lines.map((l) => `${l.quantity} × ${l.name}`).join(', ') }} · {{ fmtDate(o.created_at, { day: 'numeric', month: 'short' }) }} {{ fmtTime(o.created_at) }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-3 max-sm:w-full max-sm:justify-between">
              <span class="tabular font-display text-lg font-semibold">{{ o.total ? money(o.total, o.currency) : t('common.free') }}</span>
              <UiAppButton v-if="canRefund && o.status === 'PAID' && o.total > 0" variant="ghost" :disabled="busy === o.id" @click="refund(o)"><RotateCcw class="h-4 w-4" aria-hidden /> {{ t('door.refund.action') }}</UiAppButton>
            </div>
          </li>
        </ul>
        <div v-if="orderMore" class="text-center"><UiAppButton variant="outline" :disabled="loading" @click="loadOrders(true)">{{ t('door.more') }}</UiAppButton></div>
      </template>
    </template>

    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="scanOpen" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-labelledby="sc-h" @keydown.esc="closeScanner">
          <div class="absolute inset-0 bg-night/60" aria-hidden="true" @click="closeScanner" />
          <div class="sheet-panel absolute inset-x-0 bottom-0 max-h-[96dvh] overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:max-h-[94vh] sm:w-[30rem] sm:rounded-panel sm:p-6">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0"><h2 id="sc-h" class="font-display text-2xl font-semibold">{{ t('door.scan') }}</h2><p class="mt-0.5 truncate text-sm text-mute">{{ ev?.title }} · <span class="tabular">{{ t('door.inOf', { n: fmtNumber(inside), m: fmtNumber(people) }) }}</span></p></div>
              <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2" :aria-label="t('common.close')" @click="closeScanner"><X class="h-4 w-4" aria-hidden /></button>
            </div>

            <div class="mt-4"><OrgTicketScanner :paused="checking" @code="submitCode" /></div>

            <div class="mt-3 min-h-[5.5rem]" aria-live="assertive">
              <div v-if="result" :key="result.at" class="flex items-start gap-3 rounded-card p-4" :class="result.kind === 'ok' ? 'bg-ok text-white' : result.kind === 'already' ? 'bg-warn text-white' : 'bg-bad text-white'">
                <component :is="result.kind === 'ok' ? CircleCheck : result.kind === 'already' ? TriangleAlert : ShieldX" class="mt-0.5 h-7 w-7 shrink-0" aria-hidden />
                <div class="min-w-0"><p class="text-xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ result.title }}</p><p class="mt-0.5 text-sm opacity-95 [overflow-wrap:anywhere]">{{ result.text }}</p></div>
              </div>
              <p v-else class="rounded-card bg-grp p-4 text-sm text-mute">{{ t('door.tip') }}</p>
            </div>

            <button v-if="!manual" type="button" class="mt-2 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="manual = true"><Keyboard class="h-4 w-4" aria-hidden /> {{ t('door.typeCode') }}</button>
            <form v-else class="mt-3 flex gap-2" @submit.prevent="submitCode(typed)">
              <label for="sc-in" class="sr-only">{{ t('door.code') }}</label>
              <input id="sc-in" v-model="typed" autocomplete="off" autocapitalize="characters" autocorrect="off" :spellcheck="false" enterkeyhint="go" :class="[inputCls, 'font-mono uppercase']" :placeholder="t('door.codePlaceholder')" />
              <UiAppButton type="submit" :disabled="checking || !typed.trim()">{{ t('door.checkIn') }}</UiAppButton>
            </form>

            <ul v-if="history.length > 1" class="mt-4 space-y-1.5 text-sm" :aria-label="t('door.recent')">
              <li v-for="h in history.slice(1)" :key="h.at" class="flex items-center gap-2 text-mute"><component :is="h.kind === 'ok' ? CircleCheck : h.kind === 'already' ? TriangleAlert : Ban" class="h-4 w-4 shrink-0" :class="h.kind === 'ok' ? 'text-ok' : h.kind === 'already' ? 'text-warn' : 'text-bad'" aria-hidden /><span class="truncate">{{ h.title }}</span><span class="ml-auto shrink-0 tabular text-xs">{{ fmtTime(new Date(h.at).toISOString()) }}</span></li>
            </ul>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
