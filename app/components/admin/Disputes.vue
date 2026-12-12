<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
import type { ApiAdminDispute, DisputeStatus } from '~/utils/api'

// Every payment a buyer disputed with their bank. They are answered at the payment company; what this page
// is for is knowing which, and until when.
const { t } = useI18n()
const admin = useAdminPayouts()
const toast = useToast()
const { ago } = useNotificationView()
type Show = 'open' | 'decided'
const show = ref<Show>('open')
const views = computed(() => (['open', 'decided'] as Show[]).map((v) => ({ id: v, label: t(`adminPayouts.disputes.${v}`) })))
const list = useCursorPages<ApiAdminDispute>((cursor) => admin.disputes(show.value === 'decided', cursor))
const { items, page, pages, failed, turning } = list
const now = ref(Date.now())
const load = () => { now.value = Date.now(); void list.load() }
watch(show, load)
onMounted(load)

const PROVIDERS = { STRIPE: 'Stripe', XENDIT: 'Xendit', PAYSTACK: 'Paystack', STARTBUTTON: 'StartButton' } as const
const tones: Record<DisputeStatus, string> = { INQUIRY: 'bg-line text-mute', OPEN: 'bg-warn-tint text-warn', WON: 'bg-ok-tint text-ok', LOST: 'bg-bad-tint text-bad' }
const day = (d: string) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' })
const moment = (d: string) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
/** A deadline only matters while the bank is still deciding. */
const due = (d: ApiAdminDispute) => (d.status === 'OPEN' || d.status === 'INQUIRY' ? d.respond_by : null)
const late = (iso: string) => new Date(iso).getTime() <= now.value
const busy = ref('')
const refresh = async (d: ApiAdminDispute) => {
  if (busy.value) return
  busy.value = d.id
  try {
    await admin.refresh(d.id)
    await list.refresh()
    now.value = Date.now()
  } catch (e) {
    toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
  } finally { busy.value = '' }
}
</script>

<template>
  <section id="admin-disputes" :aria-label="t('adminPayouts.tabs.disputes')" :aria-busy="!items && !failed">
    <p class="max-w-prose text-sm text-mute">{{ t('adminPayouts.disputes.how') }}</p>
    <UiTabs v-model="show" :items="views" :label="t('adminPayouts.disputes.show')" name="disputes-show" kind="choice" size="sm" class="my-4" />
    <div v-if="failed" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 ring-1 ring-sep">
      <p class="text-sm text-mute" role="alert">{{ t('adminPayouts.loadError') }}</p>
      <UiAppButton variant="soft" @click="load"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('adminPayouts.retry') }}</UiAppButton>
    </div>
    <div v-else-if="!items" class="h-28 animate-pulse rounded-card bg-surface ring-1 ring-sep" />
    <p v-else-if="!items.length" class="rounded-card bg-surface p-4 text-sm text-mute ring-1 ring-sep sm:p-5">{{ t(show === 'decided' ? 'adminPayouts.disputes.emptyDecided' : 'adminPayouts.disputes.empty') }}</p>
    <template v-else>
      <ul class="divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
        <li v-for="d in items" :key="d.id" class="px-4 py-4 sm:px-5">
          <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
            <div class="min-w-0 flex-1 basis-60 text-sm [overflow-wrap:anywhere]">
              <p class="text-base font-semibold">{{ d.organizer_name }}</p>
              <p>{{ d.event_title }} · {{ t('org.payouts.disputes.booking', { reference: d.order_reference }) }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-3">
              <span class="font-semibold tabular-nums">{{ money(d.amount, d.currency) }}</span>
              <span class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="tones[d.status]">{{ t(`org.payouts.disputes.s.${d.status}`) }}</span>
            </div>
          </div>
          <p v-if="due(d)" class="mt-2 text-sm font-semibold" :class="late(due(d)!) ? 'text-bad' : 'text-warn'">{{ t(late(due(d)!) ? 'adminPayouts.disputes.overdue' : 'adminPayouts.disputes.due', { date: moment(due(d)!) }) }}</p>
          <p class="mt-1 text-sm">{{ t(`org.payouts.disputes.r.${d.reason}`) }}</p>
          <p v-if="d.status === 'LOST'" class="mt-1 text-sm">{{ t('adminPayouts.disputes.taken', { amount: money(d.taken, d.currency) }) }}</p>
          <p v-if="d.fee" class="mt-1 text-sm">{{ t('adminPayouts.disputes.fee', { amount: money(d.fee, d.currency) }) }}</p>
          <div class="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p class="min-w-0 text-sm text-mute [overflow-wrap:anywhere]">{{ t('adminPayouts.disputes.id', { id: d.provider_dispute_id, provider: PROVIDERS[d.provider] }) }} · {{ day(d.opened_at) }} · {{ t('adminPayouts.disputes.checked', { when: ago(d.checked_at, now) }) }}</p>
            <UiAppButton variant="soft" :disabled="!!busy" @click="refresh(d)"><RefreshCw class="h-4 w-4" :class="busy === d.id ? 'animate-spin motion-reduce:animate-none' : ''" aria-hidden /> {{ t('adminPayouts.disputes.refresh') }}</UiAppButton>
          </div>
        </li>
      </ul>
      <UiPager :model-value="page" :pages="pages" :per-page="ADMIN_PAYOUTS_PER_PAGE" :count="items.length" :busy="turning" scroll-to="admin-disputes" @update:model-value="list.go" />
    </template>
  </section>
</template>
