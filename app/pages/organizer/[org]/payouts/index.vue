<script setup lang="ts">
import { Info } from 'lucide-vue-next'
import { isOver } from '~/composables/useEventOps'
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.payouts')} · Lykpass` }))
const org = useOrganizer()
const route = useRoute()
const orgPath = useOrgPath()
// Coming back from the payment provider to the old address: setup lives on Payout accounts now.
if (route.query.setup) navigateTo(orgPath({ path: '/organizer/payouts/accounts', query: route.query as Record<string, string> }), { replace: true })
const orders = useOrders()
const list = usePublicOrgEvents()
const toast = useToast()
// The real payout account, verified by the payment provider (set up on Payout accounts; summed up by <OrgPayoutDestinations>).
const { ready: accountReady } = usePayouts()
const rows = computed(() => list.value.map((e) => {
  const open = orders.value.filter((o) => o.eventSlug === e.slug && o.status === 'refund-requested').length
  const req = org.value.payouts[e.slug]
  let status: { tone: 'ok' | 'warn' | 'mute' | 'bad'; label: string; why?: string; can: boolean } = { tone: 'ok', label: t('org.payouts.st.ready'), can: true }
  if (req) status = req.state === 'approved' ? { tone: 'ok', label: t('org.payouts.st.approved'), why: t('org.payouts.why.approved'), can: false } : req.state === 'held' ? { tone: 'bad', label: t('org.payouts.st.hold'), why: req.note || t('org.payouts.why.held'), can: false } : { tone: 'warn', label: t('org.payouts.st.requested'), why: t('org.payouts.why.requested'), can: false }
  else if (e.status === 'cancelled') status = { tone: 'mute', label: t('org.payouts.st.nothing'), why: t('org.payouts.why.cancelled'), can: false }
  else if (e.moderation && e.moderation.state !== 'clear') status = { tone: 'warn', label: t('org.payouts.st.hold'), why: t('org.payouts.why.review'), can: false }
  else if (!isOver(e)) status = { tone: 'mute', label: t('org.payouts.st.after'), why: t('org.payouts.why.after', { date: fmtDate(e.endsAt, undefined, e.timezone) }), can: false }
  else if (open) status = { tone: 'warn', label: t('org.payouts.st.hold'), why: t('org.payouts.why.refunds', { n: open }, open), can: false }
  else if (!accountReady.value) status = { tone: 'warn', label: t('org.payouts.st.account'), why: t('org.payouts.why.account'), can: false }
  return { e, status, gross: grossOf(e), open }
}))
const paged = usePaged(rows, 8)
const request = (slug: string) => { org.value.payouts[slug] = { state: 'requested', at: Date.now() }; toast.push(t('org.payouts.toast.requested')) }
const tones = { ok: 'bg-ok-tint text-ok', warn: 'bg-warn-tint text-warn', mute: 'bg-line text-mute', bad: 'bg-bad-tint text-bad' }
</script>

<template>
  <div class="max-w-4xl space-y-8">
    <header><h2 class="font-display text-3xl font-semibold">{{ t('org.nav.payouts') }}</h2><p class="mt-1 text-mute">{{ t('org.payouts.intro') }}</p></header>

    <OrgPayoutDestinations />

    <section aria-labelledby="ev-h"><h3 id="ev-h" class="mb-3 scroll-mt-24 px-0.5 font-display text-xl font-semibold">{{ t('org.payouts.byEvent') }}</h3>
      <ul class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
        <li v-for="(r, i) in paged.rows.value" :key="r.e.id" class="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-5" :class="i ? 'border-t border-sep' : ''">
          <div class="min-w-0 flex-1"><p class="truncate font-semibold">{{ r.e.title }}</p><p class="text-sm text-mute [overflow-wrap:anywhere]">{{ fmtDate(r.e.startsAt, undefined, r.e.timezone) }} · {{ t('org.payouts.gross', { amount: naira(r.gross, r.e.currency) }) }}</p><p v-if="r.status.why" class="mt-0.5 text-sm text-mute">{{ r.status.why }}</p></div>
          <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 sm:justify-end">
            <span class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="tones[r.status.tone]">{{ r.status.label }}</span>
            <UiAppButton variant="outline" :disabled="!r.status.can" @click="request(r.e.slug)">{{ t('org.payouts.request') }}</UiAppButton>
          </div>
        </li>
      </ul>
      <UiPager v-model="paged.page.value" :total="paged.total.value" :per-page="paged.perPage" scroll-to="ev-h" />
    </section>
    <div class="flex items-start gap-3 rounded-card bg-surface ring-1 ring-sep p-4 text-sm text-mute"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><p>{{ t('org.payouts.note') }}</p></div>
  </div>
</template>
