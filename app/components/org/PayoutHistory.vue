<script setup lang="ts">
import { ChevronDown, RefreshCw } from 'lucide-vue-next'
import type { ApiPayout, ApiPayoutDetail, ApiPayoutLine, PayoutStatus } from '~/utils/api'

// Payouts that went out, newest first, 20 at a time. Each opens to the events it paid for.
// Read only: payouts are made by Lykpass's daily run, never from here.
const { t, locale } = useI18n()
const { can, workspace } = useOrgRole()
const payouts = usePayouts()
const allowed = computed(() => can('payouts.manage'))
const items = ref<ApiPayout[]>([])
const cursor = ref<string | null>(null)
const loaded = ref(false)
const loading = ref(false)
const failed = ref(false)
// What each payout paid for, fetched the first time it is opened. Declared before the watcher below,
// which runs at once and clears them.
const open = ref<string | null>(null)
const details = ref<Record<string, ApiPayoutDetail | 'error'>>({})

const load = async (more = false) => {
  if (more && loading.value) return
  const org = workspace.value?.organizer_id
  const stale = () => org !== workspace.value?.organizer_id // another organizer was picked meanwhile
  loading.value = true
  failed.value = false
  try {
    const page = await payouts.history(more ? cursor.value : null)
    if (stale()) return
    items.value = more ? [...items.value, ...page.items] : page.items
    cursor.value = page.next
    loaded.value = true
  } catch { if (!stale()) failed.value = true } finally { if (!stale()) loading.value = false }
}
watch([() => workspace.value?.organizer_id, allowed], () => {
  items.value = []; cursor.value = null; loaded.value = false; open.value = null; details.value = {}
  if (allowed.value) void load()
}, { immediate: true })

const names = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }))
const country = (code: string) => names.value.of(code) ?? code
const day = (d: string) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' })
const PROVIDERS = { STRIPE: 'Stripe', XENDIT: 'Xendit', PAYSTACK: 'Paystack', STARTBUTTON: 'StartButton' } as const
const where = (p: ApiPayout) => p.destination.bank_name && p.destination.bank_account_last4
  ? `${p.destination.bank_name} ••••${p.destination.bank_account_last4}`
  : PROVIDERS[p.destination.provider]
const tones: Record<PayoutStatus, string> = { PENDING: 'bg-line text-mute', PROCESSING: 'bg-warn-tint text-warn', PAID: 'bg-ok-tint text-ok', FAILED: 'bg-bad-tint text-bad' }
/** The date that says the most about where it stands. */
const when = (p: ApiPayout) => p.paid_at ?? p.failed_at ?? p.sent_at ?? p.created_at

const toggle = async (id: string) => {
  open.value = open.value === id ? null : id
  if (open.value !== id || (details.value[id] && details.value[id] !== 'error')) return
  try { details.value = { ...details.value, [id]: await payouts.payout(id) } } catch { details.value = { ...details.value, [id]: 'error' } }
}
/** How a line adds up, when there is more to it than sales. */
const parts = (l: ApiPayoutLine, currency: string) => {
  const amount = (n: number) => ({ amount: money(n, currency) })
  const out: string[] = []
  if (l.refunds) out.push(t('org.payouts.history.refunds', amount(-l.refunds)))
  if (l.disputes) out.push(t(l.disputes < 0 ? 'org.payouts.history.disputes' : 'org.payouts.history.disputesBack', amount(Math.abs(l.disputes))))
  if (l.dispute_fees) out.push(t(l.dispute_fees < 0 ? 'org.payouts.history.disputeFees' : 'org.payouts.history.disputeFeesBack', amount(Math.abs(l.dispute_fees))))
  return out.length ? [t('org.payouts.history.sales', amount(l.sales)), ...out] : out
}
const detail = (id: string) => { const d = details.value[id]; return d && d !== 'error' ? d : null }
</script>

<template>
  <section v-if="allowed" aria-labelledby="hist-h" :aria-busy="loading">
    <h3 id="hist-h" class="mb-3 px-0.5 font-display text-xl font-semibold">{{ t('org.payouts.history.title') }}</h3>

    <div v-if="failed && !items.length" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 ring-1 ring-sep">
      <p class="text-sm text-mute" role="alert">{{ t('org.payouts.history.loadError') }}</p>
      <UiAppButton variant="soft" @click="load()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
    </div>

    <div v-else-if="!loaded" class="h-24 animate-pulse rounded-card bg-surface ring-1 ring-sep" />

    <p v-else-if="!items.length" class="rounded-card bg-surface p-4 text-sm text-mute ring-1 ring-sep sm:p-5">{{ t('org.payouts.history.empty') }}</p>

    <template v-else>
      <ul class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
        <li v-for="(p, i) in items" :key="p.id" :class="i ? 'border-t border-sep' : ''">
          <button
            type="button"
            class="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink sm:px-5"
            :aria-expanded="open === p.id"
            :aria-controls="`payout-${p.id}`"
            @click="toggle(p.id)"
          >
            <UiFlag :country="p.country" class="!h-5 !w-7 shrink-0 !rounded-[0.25rem]" />
            <span class="min-w-0 flex-1">
              <span class="block font-semibold tabular-nums [overflow-wrap:anywhere]">{{ money(p.amount, p.currency) }}</span>
              <span class="block truncate text-sm text-mute">{{ day(when(p)) }} · {{ where(p) }}</span>
            </span>
            <span class="shrink-0 rounded-tag px-2.5 py-1 text-xs font-semibold" :class="tones[p.status]">{{ t(`org.payouts.history.s.${p.status}`) }}</span>
            <ChevronDown class="h-4 w-4 shrink-0 text-mute transition-transform" :class="open === p.id ? 'rotate-180' : ''" aria-hidden />
          </button>

          <div v-if="open === p.id" :id="`payout-${p.id}`" class="border-t border-sep bg-canvas px-4 py-3 text-sm sm:px-5">
            <p class="text-mute">{{ country(p.country) }} · {{ p.currency }}</p>
            <p v-if="p.status === 'FAILED'" class="mt-1 text-bad">{{ t('org.payouts.history.failed') }}</p>
            <p v-if="details[p.id] === 'error'" class="mt-2 text-mute" role="alert">{{ t('org.payouts.history.detailsError') }}</p>
            <div v-else-if="!detail(p.id)" class="mt-2 h-10 animate-pulse rounded-ctl bg-surface" />
            <template v-else>
              <p class="mt-2 font-semibold">{{ t('org.payouts.history.details') }}</p>
              <ul class="mt-1 divide-y divide-sep">
                <li v-for="(l, j) in detail(p.id)!.lines" :key="l.event_id ?? `returned-${j}`" class="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-start sm:gap-4">
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-medium">{{ l.title ?? t('org.payouts.history.returned') }}</span>
                    <span v-if="l.event_id && parts(l, p.currency).length" class="block text-mute">{{ parts(l, p.currency).join(' · ') }}</span>
                  </span>
                  <span class="shrink-0 font-semibold tabular-nums" :class="l.amount < 0 ? 'text-warn' : ''">{{ money(l.amount, p.currency) }}</span>
                </li>
              </ul>
            </template>
          </div>
        </li>
      </ul>
      <p v-if="failed" class="mt-2 px-0.5 text-sm text-mute" role="alert">{{ t('org.payouts.history.loadError') }}</p>
      <div v-if="cursor" class="mt-3 flex justify-center">
        <UiAppButton variant="soft" :disabled="loading" @click="load(true)">{{ t('org.payouts.history.more') }}</UiAppButton>
      </div>
    </template>
  </section>
</template>
