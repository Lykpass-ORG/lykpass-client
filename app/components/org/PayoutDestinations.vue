<script setup lang="ts">
import { ArrowRight, ChevronRight, Landmark, RefreshCw } from 'lucide-vue-next'
import type { ApiPayoutSetup, PayoutSetupStatus } from '~/utils/api'

// The top of Payouts: where the money goes, in one glance, with the way to the Payout accounts page.
// Setting accounts up happens there, so this page stays about the money itself.
const { t, locale } = useI18n()
const orgPath = useOrgPath()
const { can, workspace } = useOrgRole()
const payouts = usePayouts()
const { setups } = payouts
const allowed = computed(() => can('payouts.manage'))
const failed = ref(false)
const fetchAll = async () => {
  failed.value = false
  try { await payouts.load() } catch { failed.value = true }
}
watch([() => workspace.value?.organizer_id, allowed], () => { payouts.clear(); if (allowed.value) void fetchAll() }, { immediate: true })

const to = computed(() => orgPath('/organizer/payouts/accounts'))
const names = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }))
// Accounts that exist (a country only offered, never started, isn't one yet). Home first, then the
// ones that need the organizer, so what matters is in view even when only a few rows are shown.
const rank: Record<PayoutSetupStatus, number> = { REJECTED: 0, ACTION_REQUIRED: 1, IN_REVIEW: 2, ACTIVE: 3, NOT_STARTED: 4 }
const opened = computed(() => (setups.value ?? []).filter((s) => s.status !== 'NOT_STARTED')
  .sort((a, b) => Number(b.home) - Number(a.home) || rank[a.status] - rank[b.status]))
// This page is about the money: past three accounts, two rows and a "+N more" line, the rest on Payout accounts.
const MAX = 3
const shown = computed(() => (opened.value.length > MAX ? opened.value.slice(0, MAX - 1) : opened.value))
const rest = computed(() => opened.value.slice(shown.value.length))
const restNeedsAction = computed(() => rest.value.filter((s) => s.status === 'ACTION_REQUIRED' || s.status === 'REJECTED').length)
type Tone = 'ok' | 'info' | 'warn' | 'bad'
const looks: Record<Exclude<PayoutSetupStatus, 'NOT_STARTED'>, { tone: Tone; label: string }> = {
  ACTIVE: { tone: 'ok', label: 'org.payouts.verified' },
  IN_REVIEW: { tone: 'info', label: 'org.payouts.setup.inReview' },
  ACTION_REQUIRED: { tone: 'warn', label: 'org.payouts.setup.actionNeeded' },
  REJECTED: { tone: 'bad', label: 'org.payouts.setup.notApproved' },
}
const look = (s: ApiPayoutSetup) => looks[s.status as keyof typeof looks]
const tones: Record<Tone, string> = { ok: 'bg-ok-tint text-ok ring-ok/25', info: 'bg-info-tint text-info ring-info/25', warn: 'bg-warn-tint text-warn ring-warn/25', bad: 'bg-bad-tint text-bad ring-bad/25' }
const dots: Record<Tone, string> = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', bad: 'bg-bad' }
/** "GTBank ••6047": the bank account paid, when the provider has told us (Paystack, Stripe). */
const detail = (s: ApiPayoutSetup) => (s.bank_account ? `${s.bank_account.bank_name} ••${s.bank_account.last4}` : '')
</script>

<template>
  <section v-if="allowed" aria-labelledby="dest-h" :aria-busy="!setups && !failed">
    <div v-if="failed" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 ring-1 ring-sep">
      <p class="text-sm text-mute" role="alert">{{ t('org.payouts.setup.loadError') }}</p>
      <UiAppButton variant="soft" @click="fetchAll"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
    </div>

    <div v-else-if="!setups" class="h-[4.5rem] animate-pulse rounded-card bg-surface ring-1 ring-sep" />

    <!-- Nothing set up yet: one clear next step. -->
    <div v-else-if="!opened.length" class="flex flex-col gap-4 rounded-card bg-warn-tint/60 p-4 ring-1 ring-warn/25 sm:flex-row sm:items-center sm:p-5">
      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl bg-surface text-warn ring-1 ring-warn/25"><Landmark class="h-5 w-5" aria-hidden /></span>
      <div class="min-w-0 flex-1">
        <h3 id="dest-h" class="font-semibold">{{ t('org.payouts.dest.setupTitle') }}</h3>
        <p class="text-sm text-ink-2">{{ t('org.payouts.dest.setupText') }}</p>
      </div>
      <UiAppButton :to="to" class="w-full sm:w-auto">{{ t('org.payouts.dest.setup') }} <ArrowRight class="h-4 w-4" aria-hidden /></UiAppButton>
    </div>

    <!-- Where the money goes; the whole card opens Payout accounts. -->
    <NuxtLink v-else :to="to" class="group block overflow-hidden rounded-card bg-surface ring-1 ring-sep transition-shadow hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
      <div class="flex items-center justify-between gap-3 border-b border-sep px-4 py-3 sm:px-5">
        <h3 id="dest-h" class="text-sm font-semibold text-mute">{{ t('org.payouts.dest.title') }}</h3>
        <span class="inline-flex items-center gap-0.5 text-sm font-semibold text-ink">{{ t('org.payouts.dest.manage') }} <ChevronRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></span>
      </div>
      <ul>
        <li v-for="(s, i) in shown" :key="s.country" class="flex items-center gap-3 px-4 py-3 sm:px-5" :class="i ? 'border-t border-sep' : ''">
          <UiFlag :country="s.country" class="!h-6 !w-8 shrink-0 !rounded-[0.3rem]" />
          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium">{{ names.of(s.country) ?? s.country }}</span>
            <!-- Who pays it out, then where to: "Stripe  Deutsche Bank ••4242". -->
            <span v-if="s.provider || detail(s)" class="mt-0.5 flex min-w-0 items-center gap-2">
              <OrgProviderBadge v-if="s.provider" :provider="s.provider" class="shrink-0" />
              <span v-if="detail(s)" class="min-w-0 truncate text-sm text-mute">{{ detail(s) }}</span>
            </span>
          </span>
          <span class="inline-flex shrink-0 items-center gap-1.5 rounded-tag px-2 py-0.5 text-xs font-semibold ring-1 ring-inset" :class="tones[look(s).tone]"><span class="h-1.5 w-1.5 rounded-full" :class="dots[look(s).tone]" aria-hidden="true" />{{ t(look(s).label) }}</span>
        </li>
        <!-- The rest, in one line: their flags, how many, and whether any of them needs the organizer. -->
        <li v-if="rest.length" class="flex items-center gap-3 border-t border-sep px-4 py-3 sm:px-5">
          <span class="flex shrink-0 -space-x-2" aria-hidden="true">
            <UiFlag v-for="(s, i) in rest.slice(0, 3)" :key="s.country" :country="s.country" class="!h-6 !w-8 !rounded-[0.3rem] ring-2 ring-surface" :class="i === 2 ? 'max-sm:!hidden' : ''" />
          </span>
          <span class="min-w-0 flex-1 text-sm font-medium leading-snug text-ink-2">{{ t('org.payouts.dest.more', { n: rest.length }, rest.length) }}</span>
          <span v-if="restNeedsAction" class="inline-flex shrink-0 items-center gap-1.5 rounded-tag px-2 py-0.5 text-xs font-semibold ring-1 ring-inset" :class="tones.warn"><span class="h-1.5 w-1.5 rounded-full" :class="dots.warn" aria-hidden="true" />{{ t('org.payouts.setup.actionNeeded') }}</span>
        </li>
      </ul>
    </NuxtLink>
  </section>
</template>
