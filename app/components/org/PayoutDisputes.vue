<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
import type { ApiDispute, DisputeStatus } from '~/utils/api'

// Payments whose buyer asked their bank for the money back: where each stands, what it cost, and until when
// proof still helps. Most organizers never have one, so without any this shows nothing at all.
const { t } = useI18n()
const { can, workspace } = useOrgRole()
const payouts = usePayouts()
const allowed = computed(() => can('payouts.manage'))
const PER_PAGE = 10
const list = useCursorPages<ApiDispute>((cursor) => payouts.disputes(cursor))
const { items, page, pages, failed, turning } = list
watch([() => workspace.value?.organizer_id, allowed], () => { if (allowed.value) void list.load() }, { immediate: true })

const day = (d: string) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' })
const moment = (d: string) => fmtDate(d, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const says = (d: ApiDispute) => {
  if (d.status === 'WON') return t('org.payouts.disputes.won')
  if (d.status === 'LOST') return d.taken > 0 ? t('org.payouts.disputes.lost', { amount: money(d.taken, d.currency) }) : t('org.payouts.disputes.lostNothing')
  return d.respond_by && new Date(d.respond_by).getTime() > Date.now() ? t('org.payouts.disputes.respondBy', { date: moment(d.respond_by) }) : ''
}
const tones: Record<DisputeStatus, string> = { INQUIRY: 'bg-line text-mute', OPEN: 'bg-warn-tint text-warn', WON: 'bg-ok-tint text-ok', LOST: 'bg-bad-tint text-bad' }
</script>

<template>
  <section v-if="allowed && (failed || items?.length)" id="disputes" aria-labelledby="disp-h">
    <h3 id="disp-h" class="px-0.5 font-display text-xl font-semibold">{{ t('org.payouts.disputes.title') }}</h3>

    <div v-if="failed" class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 ring-1 ring-sep">
      <p class="text-sm text-mute" role="alert">{{ t('org.payouts.disputes.loadError') }}</p>
      <UiAppButton variant="soft" @click="list.load()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
    </div>

    <template v-else-if="items">
      <p class="mb-3 mt-1 px-0.5 text-sm text-mute">{{ t('org.payouts.disputes.intro') }}</p>
      <ul class="divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
        <li v-for="d in items" :key="d.id" class="px-4 py-3.5 sm:px-5">
          <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
            <div class="min-w-0 max-w-full flex-1 basis-48">
              <p class="truncate font-semibold">{{ d.event_title }}</p>
              <p class="text-sm text-mute">{{ t('org.payouts.disputes.booking', { reference: d.order_reference }) }} · {{ day(d.opened_at) }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-3">
              <span class="font-semibold tabular-nums">{{ money(d.amount, d.currency) }}</span>
              <span class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="tones[d.status]">{{ t(`org.payouts.disputes.s.${d.status}`) }}</span>
            </div>
          </div>
          <p class="mt-2 max-w-prose text-sm">{{ t(`org.payouts.disputes.r.${d.reason}`) }} {{ says(d) }}</p>
        </li>
      </ul>
      <UiPager :model-value="page" :pages="pages" :per-page="PER_PAGE" :count="items.length" :busy="turning" scroll-to="disputes" @update:model-value="list.go" />
    </template>
  </section>
</template>
