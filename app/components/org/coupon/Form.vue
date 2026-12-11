<script setup lang="ts">
import { Check, ChevronDown, Gift, Info, Percent, RefreshCw, Tag, X } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
import type { ApiCoupon, ApiCouponInput, ApiCouponKind } from '~/utils/api'

/**
 * Make or change a coupon. What everyone needs comes first (what it gives, the code, where it works); dates
 * and limits are one tap away with sensible defaults (once per buyer, no end). The stub above the button
 * is the coupon as it stands. Once a buyer has used it, only its note, dates and limits can change
 * (the API's rule: people were promised the rest), so only those are shown.
 */
const props = defineProps<{ coupon?: ApiCoupon | null }>()
const busy = defineModel<boolean>('busy', { default: false })
const emit = defineEmits<{ saved: [coupon: ApiCoupon, message: string]; cancel: [] }>()
const { t } = useI18n()
const api = useCoupons()
const store = useMyEvents()
const orgId = useCurrentOrganizerId()
const countries = useCountries()
const auth = useAuth()

const c = props.coupon ?? null
const locked = !!c?.locked
const zoneOf = (e: { timezone: string } | null) => e?.timezone ?? browserTimeZone()
const dateOf = (iso: string | null) => (iso ? utcToZoned(iso, zoneOf(c?.event ?? null)).date : '')
const major = (minor: number | null, currency: string | null) => (minor && currency ? String(fromMinor(minor, currency)) : '')
const f = reactive({
  code: c?.code ?? '', note: c?.note ?? '', kind: (c?.kind ?? 'PERCENT') as ApiCouponKind,
  percent: c?.percent_off ? String(c.percent_off) : '20', maxDiscount: major(c?.max_discount ?? null, c?.currency ?? null),
  amount: major(c?.amount_off ?? null, c?.currency ?? null), per: (c?.amount_per ?? 'ORDER') as 'ORDER' | 'TICKET',
  buy: String(c?.buy_quantity ?? 2), get: String(c?.get_quantity ?? 1),
  scope: (c && !c.event ? 'all' : 'event') as 'event' | 'all', slug: c?.event?.slug ?? '', tiers: c?.tiers.map((x) => x.id) ?? [],
  currency: c?.currency ?? '',
  minTickets: c && c.min_tickets > 1 ? String(c.min_tickets) : '', minAmount: major(c?.min_amount ?? null, c?.currency ?? null),
  from: dateOf(c?.starts_at ?? null), until: dateOf(c?.ends_at ?? null),
  maxUses: c?.max_uses ? String(c.max_uses) : '', perBuyer: c ? (c.max_per_buyer ? String(c.max_per_buyer) : '') : '1',
})
const { fields, form, reset, fail } = useFormErrors()

/* The event it is for, as the organizer sees it (its ticket types and prices). */
const event = shallowRef<LykEvent | undefined>()
const loadEvent = async () => {
  try {
    // A new coupon starts on the event coming up next, which is most often the one meant.
    const found = f.slug ? await store.readPage({ slug: f.slug, limit: 1 }) : await store.readPage({ status: ['PUBLISHED'], when: 'UPCOMING', limit: 1 })
    const e = found.items[0]
    if (!e) { if (!c) f.scope = 'all'; return }
    event.value = e
    f.slug = e.slug
  } catch { /* the picker can still be used */ }
}
const pickEvent = (e: LykEvent) => { if (e.id !== event.value?.id) f.tiers = []; event.value = e; delete fields.value.event_id }
const useScope = (s: 'event' | 'all') => { f.scope = s; if (s === 'event' && !event.value) void loadEvent() }
onMounted(() => { void countries.load(); if (f.scope === 'event') void loadEvent() })
const tierList = computed(() => (f.scope === 'event' ? event.value?.tiers ?? [] : []))
const toggleTier = (id: string) => { f.tiers = f.tiers.includes(id) ? f.tiers.filter((x) => x !== id) : [...f.tiers, id]; delete fields.value.tier_ids }

/* Money is in the event's currency; for every event, in the one chosen (the home country's to begin with). */
const currencies = computed(() => [...new Set((countries.countries.value ?? []).map((x) => x.currency))].sort().map((value) => ({ value, label: `${value} (${currencySymbol(value)})` })))
const home = computed(() => (countries.countries.value ?? []).find((x) => x.code === auth.state.value.organizer?.country)?.currency ?? currencies.value[0]?.value ?? '')
watch(home, (v) => { if (!f.currency) f.currency = v }, { immediate: true })
const cur = computed(() => (f.scope === 'event' ? event.value?.currency ?? c?.event?.currency ?? f.currency : f.currency) || 'EUR')

/** "12,50" and "12.50" both read as 12.5; nothing or nonsense is null. */
const num = (s: string) => { const v = s.trim().replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null }
const whole = (s: string) => { const n = num(s); return n !== null && Number.isInteger(n) && n > 0 ? n : null }
const minor = (s: string) => { const n = num(s); return n ? toMinor(n, cur.value) || null : null }

const kinds = computed(() => [
  { value: 'PERCENT' as const, icon: Percent, label: t('coupons.form.kind.PERCENT') },
  { value: 'AMOUNT' as const, icon: Tag, label: t('coupons.form.kind.AMOUNT') },
  { value: 'FREE_TICKETS' as const, icon: Gift, label: t('coupons.form.kind.FREE_TICKETS') },
])
const PERCENTS = ['10', '15', '20', '25', '50', '100']

/** A code people can read out: what it gives plus three letters or digits nobody mixes up. */
const suggest = () => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => chars[b % chars.length]).join('')
  const n = f.kind === 'PERCENT' ? Math.round(num(f.percent) ?? 0) : 0
  f.code = `${f.kind === 'FREE_TICKETS' ? 'GROUP' : n === 100 ? 'FREE' : 'SAVE'}${n && n !== 100 ? n : ''}-${tail}`
  delete fields.value.code
}
const onCode = (e: Event) => { const el = e.target as HTMLInputElement; f.code = couponCode(el.value).slice(0, 24); el.value = f.code; delete fields.value.code }

/* The stub: the coupon as it stands. */
const deal = computed(() => {
  if (c?.locked) return c.deal
  if (f.kind === 'PERCENT') { const n = num(f.percent); return n ? t('coupons.form.deal.PERCENT', { n: fmtNumber(n) }) : '…' }
  if (f.kind === 'AMOUNT') { const n = minor(f.amount); return n ? t(`coupons.form.deal.${f.per}`, { amount: money(n, cur.value) }) : '…' }
  return t('coupons.form.deal.FREE_TICKETS', { buy: whole(f.buy) ?? '…', get: whole(f.get) ?? '…' })
})
const zone = computed(() => (f.scope === 'event' ? event.value?.timezone ?? zoneOf(c?.event ?? null) : browserTimeZone()))
/** First day from 00:00, last day to its last second, in the event's time zone. A day left as it was keeps its exact time. */
const starts = computed(() => {
  if (c && f.from === dateOf(c.starts_at)) return c.starts_at
  return f.from ? zonedToUtc(f.from, '00:00', zone.value)?.toISOString() ?? null : null
})
const ends = computed(() => {
  if (c && f.until === dateOf(c.ends_at)) return c.ends_at
  const at = f.until ? zonedToUtc(f.until, '23:59', zone.value) : null
  return at ? new Date(at.getTime() + 59_000).toISOString() : null
})
const termsOf = useCouponTerms()
const terms = computed(() => {
  const list = termsOf({
    event: f.scope === 'all' ? null : { id: event.value?.id ?? '', slug: f.slug, title: event.value?.title ?? c?.event?.title ?? t('coupons.form.chooseEvent'), currency: cur.value, timezone: zone.value },
    tiers: c?.locked ? c.tiers : tierList.value.filter((x) => f.tiers.includes(x.id)).map((x) => ({ id: x.id, name: x.name })),
    min_tickets: whole(f.minTickets) ?? 1, min_amount: minor(f.minAmount), currency: cur.value, starts_at: starts.value, ends_at: ends.value, max_per_buyer: whole(f.perBuyer),
  })
  const most = f.kind === 'PERCENT' && !locked ? minor(f.maxDiscount) : null
  return most ? [t('coupons.form.upTo', { amount: money(most, cur.value) }), ...list] : list
})
/** What one ticket would cost with it, so a mistyped amount shows before the code is shared. */
const example = computed(() => {
  if (locked || f.kind === 'FREE_TICKETS') return ''
  const tier = tierList.value.find((x) => x.price > 0 && (!f.tiers.length || f.tiers.includes(x.id)))
  if (!tier) return ''
  const full = toMinor(tier.price, cur.value)
  const off = f.kind === 'PERCENT' ? Math.min(Math.round((full * Math.min(100, num(f.percent) ?? 0)) / 100), minor(f.maxDiscount) ?? Infinity) : Math.min(full, minor(f.amount) ?? 0)
  return off ? t('coupons.form.example', { name: tier.name, before: money(full, cur.value), after: full - off ? money(full - off, cur.value) : t('common.free') }) : ''
})

const more = ref(locked || !!(c && (c.note || c.ends_at || c.starts_at || c.max_uses || c.min_tickets > 1 || c.min_amount || c.max_discount || c.max_per_buyer !== 1)))
const root = ref<HTMLFormElement | null>(null)
const MORE = ['max_discount', 'min_tickets', 'min_amount', 'starts_at', 'ends_at', 'max_uses', 'max_per_buyer', 'note']
const showErrors = () => {
  if (MORE.some((k) => fields.value[k])) more.value = true
  nextTick(() => root.value?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error]')?.scrollIntoView({ block: 'center' }))
}

const save = async () => {
  if (busy.value) return
  reset()
  const bad: Record<string, string> = {}
  const optional = (key: string, text: string, value: number | null) => { if (text.trim() && !value) bad[key] = t('coupons.form.err.number') }
  if (!locked) {
    if (!isCouponCode(f.code)) bad.code = t('coupons.form.err.code')
    const pct = num(f.percent)
    const [buy, get] = [whole(f.buy), whole(f.get)]
    if (f.kind === 'PERCENT' && (pct === null || pct < 1 || pct > 100)) bad.percent_off = t('coupons.form.err.percent')
    if (f.kind === 'AMOUNT' && !minor(f.amount)) bad.amount_off = t('coupons.form.err.amount')
    if (f.kind === 'FREE_TICKETS' && (!buy || !get || buy > 50 || get > 50)) bad.buy_quantity = t('coupons.form.err.quantities')
    if (f.scope === 'event' && !event.value) bad.event_id = t('coupons.form.err.event')
    if (f.kind === 'PERCENT') optional('max_discount', f.maxDiscount, minor(f.maxDiscount))
    optional('min_tickets', f.minTickets, whole(f.minTickets))
    optional('min_amount', f.minAmount, minor(f.minAmount))
  }
  optional('max_uses', f.maxUses, whole(f.maxUses))
  optional('max_per_buyer', f.perBuyer, whole(f.perBuyer))
  if (f.from && f.until && f.until < f.from) bad.ends_at = t('coupons.form.err.dates')
  fields.value = bad
  if (Object.keys(bad).length) { showErrors(); return }

  const soft = { note: f.note.trim(), starts_at: starts.value, ends_at: ends.value, max_uses: whole(f.maxUses), max_per_buyer: whole(f.perBuyer) }
  const whole_ = (): ApiCouponInput => ({
    ...soft, code: f.code, kind: f.kind,
    percent_off: f.kind === 'PERCENT' ? num(f.percent) : null, max_discount: f.kind === 'PERCENT' ? minor(f.maxDiscount) : null,
    amount_off: f.kind === 'AMOUNT' ? minor(f.amount) : null, amount_per: f.per,
    buy_quantity: f.kind === 'FREE_TICKETS' ? whole(f.buy) : null, get_quantity: f.kind === 'FREE_TICKETS' ? whole(f.get) : null,
    event_id: f.scope === 'event' ? event.value!.id : null, tier_ids: f.scope === 'event' ? f.tiers : [],
    currency: f.scope === 'all' ? f.currency || null : null,
    min_tickets: whole(f.minTickets) ?? 1, min_amount: minor(f.minAmount),
  })
  busy.value = true
  const org = orgId.value
  try {
    const res = c ? await api.update(c.id, locked ? soft : whole_()) : await api.create(whole_())
    if (org === orgId.value) emit('saved', res.data, res.message)
  } catch (e) {
    const data = isApiError(e) ? (e.data as { field?: string } | null) : null
    if (isApiError(e) && e.code === 'COUPON_CODE_TAKEN') fields.value = { code: e.message }
    else if (isApiError(e) && e.code === 'COUPON_INVALID' && data?.field) fields.value = { [data.field]: e.message }
    else fail(e)
    showErrors()
  } finally { busy.value = false }
}

const input = 'w-full min-w-0 rounded-card border bg-paper px-3.5 py-3 field-draw focus:outline-none'
const edge = (key: string) => (fields.value[key] ? 'border-bad' : 'border-line')
const pill = 'min-h-10 rounded-ctl px-3 py-1.5 text-sm font-semibold ring-1 transition-colors'
const on = (yes: boolean) => (yes ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-line hover:bg-tint')
const days = [{ key: 'from', field: 'starts_at' }, { key: 'until', field: 'ends_at' }] as const
const today = computed(() => todayIn(zone.value))
/** The small number boxes under "Dates and limits". */
const boxes = computed(() => [
  { key: 'maxUses' as const, field: 'max_uses', label: t('coupons.form.maxUses'), empty: t('coupons.form.noLimit'), mode: 'numeric' as const, max: 7 },
  { key: 'perBuyer' as const, field: 'max_per_buyer', label: t('coupons.form.perBuyer'), empty: t('coupons.form.noLimit'), mode: 'numeric' as const, max: 4 },
  ...(locked ? [] : [
    { key: 'minTickets' as const, field: 'min_tickets', label: t('coupons.form.minTickets'), empty: t('coupons.form.none'), mode: 'numeric' as const, max: 3 },
    { key: 'minAmount' as const, field: 'min_amount', label: t('coupons.form.minAmount', { currency: currencySymbol(cur.value) }), empty: t('coupons.form.none'), mode: 'decimal' as const, max: 14 },
    ...(f.kind === 'PERCENT' ? [{ key: 'maxDiscount' as const, field: 'max_discount', label: t('coupons.form.maxDiscount', { currency: currencySymbol(cur.value) }), empty: t('coupons.form.noLimit'), mode: 'decimal' as const, max: 14 }] : []),
  ]),
])
</script>

<template>
  <form ref="root" class="flex min-h-0 flex-1 flex-col" novalidate @submit.prevent="save">
    <div class="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5 sm:p-6">
      <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert" data-error>{{ form }}</p>
      <p v-if="locked" class="flex items-start gap-2.5 rounded-card bg-tint p-3.5 text-sm"><Info class="mt-0.5 h-4 w-4 shrink-0 text-mute" aria-hidden /> <span class="min-w-0">{{ t('coupons.form.locked') }}</span></p>

      <template v-if="!locked">
        <!-- What it gives -->
        <fieldset class="min-w-0">
          <legend class="text-sm font-medium">{{ t('coupons.form.gives') }}</legend>
          <div class="mt-2 grid grid-cols-3 gap-2" role="radiogroup" :aria-label="t('coupons.form.gives')">
            <button v-for="k in kinds" :key="k.value" type="button" role="radio" :aria-checked="f.kind === k.value" class="flex min-w-0 flex-col items-start gap-2 rounded-card border p-3 text-left text-sm font-semibold leading-tight transition-colors" :class="f.kind === k.value ? 'border-ink bg-tint' : 'border-line bg-paper hover:border-mute/40'" @click="f.kind = k.value">
              <component :is="k.icon" class="h-5 w-5" :class="f.kind === k.value ? 'text-brand-ink' : 'text-mute'" :stroke-width="1.75" aria-hidden />
              <span class="min-w-0 max-w-full hyphens-auto [overflow-wrap:anywhere]">{{ k.label }}</span>
            </button>
          </div>

          <div v-if="f.kind === 'PERCENT'" class="mt-3">
            <label for="cf-pct" class="sr-only">{{ t('coupons.form.percent') }}</label>
            <div class="flex flex-wrap items-center gap-2">
              <span class="relative w-28"><input id="cf-pct" v-model="f.percent" type="text" inputmode="decimal" autocomplete="off" maxlength="6" :class="[input, edge('percent_off'), 'tabular pr-9 font-semibold']" :aria-invalid="!!fields.percent_off" aria-describedby="cf-pct-e" /><span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-mute" aria-hidden="true">%</span></span>
              <button v-for="p in PERCENTS" :key="p" type="button" :class="[pill, on(f.percent === p)]" :aria-pressed="f.percent === p" @click="f.percent = p">{{ p === '100' ? t('common.free') : `${p}%` }}</button>
            </div>
            <p v-if="fields.percent_off" id="cf-pct-e" class="mt-1.5 text-sm text-bad">{{ fields.percent_off }}</p>
          </div>

          <div v-else-if="f.kind === 'AMOUNT'" class="mt-3">
            <label for="cf-amt" class="sr-only">{{ t('coupons.form.amount') }}</label>
            <div class="flex flex-wrap items-center gap-2">
              <span class="flex min-w-0 flex-1 basis-36 items-center rounded-card border bg-paper field-draw" :class="edge('amount_off')">
                <span class="shrink-0 pl-3.5 text-mute" aria-hidden="true">{{ currencySymbol(cur) }}</span>
                <input id="cf-amt" v-model="f.amount" type="text" inputmode="decimal" autocomplete="off" maxlength="14" class="field-bare tabular w-full min-w-0 bg-transparent px-2 py-3 font-semibold" :aria-invalid="!!fields.amount_off" aria-describedby="cf-amt-e" />
              </span>
              <div class="flex gap-2" role="radiogroup" :aria-label="t('coupons.form.amount')">
                <button v-for="p in (['ORDER', 'TICKET'] as const)" :key="p" type="button" role="radio" :aria-checked="f.per === p" :class="[pill, on(f.per === p)]" @click="f.per = p">{{ t(`coupons.form.per.${p}`) }}</button>
              </div>
            </div>
            <p v-if="fields.amount_off" id="cf-amt-e" class="mt-1.5 text-sm text-bad">{{ fields.amount_off }}</p>
          </div>

          <div v-else class="mt-3">
            <div class="grid grid-cols-2 gap-3">
              <div class="min-w-0"><label for="cf-buy" class="text-sm text-mute">{{ t('coupons.form.buy') }}</label><input id="cf-buy" v-model="f.buy" type="text" inputmode="numeric" maxlength="2" :class="[input, edge('buy_quantity'), 'mt-1 tabular font-semibold']" :aria-invalid="!!fields.buy_quantity" aria-describedby="cf-buy-h" /></div>
              <div class="min-w-0"><label for="cf-get" class="text-sm text-mute">{{ t('coupons.form.get') }}</label><input id="cf-get" v-model="f.get" type="text" inputmode="numeric" maxlength="2" :class="[input, edge('get_quantity'), 'mt-1 tabular font-semibold']" :aria-invalid="!!fields.get_quantity" aria-describedby="cf-buy-h" /></div>
            </div>
            <p id="cf-buy-h" class="mt-1.5 text-sm" :class="fields.buy_quantity || fields.get_quantity ? 'text-bad' : 'text-mute'">{{ fields.buy_quantity || fields.get_quantity || t('coupons.form.freeHint') }}</p>
          </div>
        </fieldset>

        <!-- The code -->
        <div>
          <label for="cf-code" class="text-sm font-medium">{{ t('coupons.form.code') }}</label>
          <div class="mt-1.5 flex gap-2">
            <input id="cf-code" :value="f.code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="EARLY20" :class="[input, edge('code'), 'flex-1 font-mono text-lg font-semibold uppercase tracking-wide placeholder:font-normal placeholder:text-mute/50']" :aria-invalid="!!fields.code" aria-describedby="cf-code-h" @input="onCode" />
            <UiAppButton variant="soft" class="shrink-0" @click="suggest"><RefreshCw class="h-4 w-4" aria-hidden /> <span class="max-[380px]:sr-only">{{ t('coupons.form.suggest') }}</span></UiAppButton>
          </div>
          <p id="cf-code-h" class="mt-1.5 text-sm" :class="fields.code ? 'text-bad' : 'text-mute'">{{ fields.code || t('coupons.form.codeHint') }}</p>
        </div>

        <!-- Where it works -->
        <fieldset class="min-w-0">
          <legend class="text-sm font-medium">{{ t('coupons.form.where') }}</legend>
          <div class="mt-2 flex rounded-card bg-tint p-1" role="radiogroup" :aria-label="t('coupons.form.where')">
            <button v-for="s in (['event', 'all'] as const)" :key="s" type="button" role="radio" :aria-checked="f.scope === s" class="min-h-10 min-w-0 flex-1 rounded-ctl px-3 py-2 text-sm font-semibold transition-colors [overflow-wrap:anywhere]" :class="f.scope === s ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="useScope(s)">{{ t(`coupons.form.scope.${s}`) }}</button>
          </div>
          <template v-if="f.scope === 'event'">
            <OrgEventPicker v-model="f.slug" class="mt-3" :selected="event" :label="t('coupons.form.scope.event')" @pick="pickEvent" />
            <p v-if="fields.event_id" class="mt-1.5 text-sm text-bad" data-error>{{ fields.event_id }}</p>
            <div v-if="tierList.length > 1" class="mt-3">
              <p class="text-sm text-mute">{{ t('coupons.form.tickets') }}</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <button type="button" :class="[pill, on(!f.tiers.length)]" :aria-pressed="!f.tiers.length" @click="f.tiers = []">{{ t('coupons.form.allTickets') }}</button>
                <button v-for="x in tierList" :key="x.id" type="button" class="inline-flex max-w-full items-center gap-1.5" :class="[pill, on(f.tiers.includes(x.id))]" :aria-pressed="f.tiers.includes(x.id)" @click="toggleTier(x.id)"><Check v-if="f.tiers.includes(x.id)" class="h-4 w-4 shrink-0" aria-hidden /><span class="min-w-0 truncate">{{ x.name }}</span></button>
              </div>
              <p v-if="fields.tier_ids" class="mt-1.5 text-sm text-bad" data-error>{{ fields.tier_ids }}</p>
            </div>
          </template>
          <template v-else>
            <p class="mt-2 text-sm text-mute">{{ t('coupons.form.allHint') }}</p>
            <div v-if="(f.kind === 'AMOUNT' || f.minAmount || (f.kind === 'PERCENT' && f.maxDiscount)) && currencies.length > 1" class="mt-3">
              <p class="mb-1.5 text-sm font-medium">{{ t('coupons.form.currency') }}</p>
              <UiAppSelect v-model="f.currency" :options="currencies" :label="t('coupons.form.currency')" />
              <p class="mt-1.5 text-sm" :class="fields.currency ? 'text-bad' : 'text-mute'">{{ fields.currency || t('coupons.form.currencyHint') }}</p>
            </div>
          </template>
        </fieldset>
      </template>

      <!-- Dates and limits: closed until wanted. -->
      <section class="border-t border-line pt-4">
        <button v-if="!locked" type="button" class="flex min-h-11 w-full items-center justify-between gap-3 text-left" :aria-expanded="more" aria-controls="cf-more" @click="more = !more">
          <span class="min-w-0"><span class="block font-semibold">{{ t('coupons.form.more') }}</span><span class="block text-sm text-mute">{{ t('coupons.form.moreHint') }}</span></span>
          <ChevronDown class="h-5 w-5 shrink-0 text-mute transition-transform" :class="more ? 'rotate-180' : ''" aria-hidden />
        </button>
        <div v-if="more" id="cf-more" class="space-y-5" :class="locked ? '' : 'mt-4'">
          <div class="grid gap-4 sm:grid-cols-2">
            <div v-for="d in days" :key="d.key" class="min-w-0">
              <div class="mb-1.5 flex min-h-6 items-center justify-between gap-2">
                <label :for="`cf-${d.key}`" class="text-sm font-medium">{{ t(`coupons.form.${d.key}`) }}</label>
                <button v-if="f[d.key]" type="button" class="relative inline-flex items-center gap-1 text-sm text-mute before:absolute before:-inset-2 before:content-[''] hover:text-ink" :aria-label="`${t('coupons.form.clearDate')}: ${t(`coupons.form.${d.key}`)}`" @click="f[d.key] = ''"><X class="h-3.5 w-3.5" aria-hidden /> {{ t('coupons.form.clearDate') }}</button>
              </div>
              <UiAppDatePicker :id="`cf-${d.key}`" v-model="f[d.key]" :label="t(`coupons.form.${d.key}`)" :min="d.key === 'until' && f.from > today ? f.from : today" :placeholder="t(`coupons.form.${d.key}Any`)" />
              <p v-if="fields[d.field]" class="mt-1.5 text-sm text-bad" data-error>{{ fields[d.field] }}</p>
            </div>
          </div>
          <div class="grid grid-cols-2 items-end gap-4">
            <div v-for="b in boxes" :key="b.key" class="min-w-0">
              <label :for="`cf-${b.key}`" class="text-sm font-medium [overflow-wrap:anywhere]">{{ b.label }}</label>
              <input :id="`cf-${b.key}`" v-model="f[b.key]" type="text" :inputmode="b.mode" autocomplete="off" :maxlength="b.max" :placeholder="b.empty" :class="[input, edge(b.field), 'mt-1.5 tabular']" :aria-invalid="!!fields[b.field]" />
              <p v-if="fields[b.field]" class="mt-1.5 text-sm text-bad">{{ fields[b.field] }}</p>
            </div>
          </div>
          <div><label for="cf-note" class="text-sm font-medium">{{ t('coupons.form.note') }}</label><input id="cf-note" v-model="f.note" type="text" maxlength="120" autocomplete="off" :placeholder="t('coupons.form.noteHint')" :class="[input, edge('note'), 'mt-1.5']" /></div>
        </div>
      </section>

      <section class="space-y-3" :aria-label="t('coupons.form.preview')">
        <OrgCouponTicket :code="f.code" :deal="deal" :terms="terms" />
        <p v-if="example" class="text-sm [overflow-wrap:anywhere]">{{ example }}</p>
        <p class="text-sm text-mute">{{ t('coupons.form.whoPays') }}</p>
      </section>
    </div>
    <div class="flex gap-3 border-t border-sep px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:py-4">
      <UiAppButton variant="soft" block :disabled="busy" @click="emit('cancel')">{{ t('common.cancel') }}</UiAppButton>
      <UiAppButton type="submit" block :disabled="busy">{{ busy ? t('auth.working') : c ? t('coupons.form.save') : t('coupons.form.create') }}</UiAppButton>
    </div>
  </form>
</template>
