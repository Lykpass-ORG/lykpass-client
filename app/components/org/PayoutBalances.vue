<script setup lang="ts">
import { ArrowRight, CalendarClock, HandCoins, RefreshCw } from 'lucide-vue-next'
import type { ApiPayoutBalance, ApiPayoutsOverview } from '~/utils/api'

// What the organizer is owed, per country they sell in (each in its own currency): payable now,
// coming from events that haven't been over long enough, on its way, and paid out so far. Payouts
// go out by themselves, once a day; nothing here moves money.
const { t, locale } = useI18n()
const orgPath = useOrgPath()
const localePath = useLocalePath()
const { can, workspace } = useOrgRole()
const payouts = usePayouts()
const allowed = computed(() => can('payouts.manage'))
const data = ref<ApiPayoutsOverview | null>(null)
const failed = ref(false)
const fetchAll = async () => {
  failed.value = false
  data.value = null
  const org = workspace.value?.organizer_id
  const stale = () => org !== workspace.value?.organizer_id // another organizer was picked meanwhile
  try { const got = await payouts.overview(); if (!stale()) data.value = got } catch { if (!stale()) failed.value = true }
}
watch([() => workspace.value?.organizer_id, allowed], () => { if (allowed.value) void fetchAll() }, { immediate: true })

const names = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }))
const country = (code: string) => names.value.of(code) ?? code
const accounts = computed(() => orgPath('/organizer/payouts/accounts'))
const MAX_EVENTS = 5
const openEvents = ref(new Set<string>())
const toggleEvents = (key: string) => { const s = new Set(openEvents.value); if (s.has(key)) s.delete(key); else s.add(key); openEvents.value = s }

/** The line under "Available": what happens to it next. */
const next = (b: ApiPayoutBalance) => {
  const min = data.value?.minimum[b.currency] ?? 0
  if (b.available < 0) return { tone: 'warn', text: t('org.payouts.money.negative') }
  if (b.available === 0) return null
  if (b.account_status !== 'ACTIVE') return { tone: 'warn', text: t('org.payouts.money.needsAccount', { country: country(b.country) }), link: true }
  if (b.available < min) return { tone: 'mute', text: t('org.payouts.money.belowMin', { amount: money(min, b.currency) }) }
  return { tone: 'ok', text: t('org.payouts.money.next') }
}
const tones: Record<string, string> = { ok: 'text-ok', warn: 'text-warn', mute: 'text-mute' }
const day = (d: string) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' })
</script>

<template>
  <section v-if="allowed" aria-labelledby="bal-h" :aria-busy="!data && !failed">
    <h3 id="bal-h" class="mb-3 px-0.5 font-display text-xl font-semibold">{{ t('org.payouts.money.title') }}</h3>

    <div v-if="failed" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 ring-1 ring-sep">
      <p class="text-sm text-mute" role="alert">{{ t('org.payouts.money.loadError') }}</p>
      <UiAppButton variant="soft" @click="fetchAll"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
    </div>

    <div v-else-if="!data" class="h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" />

    <template v-else>
      <!-- What Lykpass keeps back for now, and why: first, since it explains the numbers below. -->
      <ul v-if="data.holds.length" class="mb-4 space-y-3">
        <li v-for="h in data.holds" :key="h.id" class="flex items-start gap-3 rounded-card bg-warn-tint p-4 sm:p-5">
          <HandCoins class="mt-0.5 h-5 w-5 shrink-0 text-warn" aria-hidden />
          <div class="min-w-0 text-sm">
            <p class="font-semibold [overflow-wrap:anywhere]">{{ h.event_id ? t('org.payouts.money.heldEvent', { event: h.event_title ?? '' }) : t('org.payouts.money.heldAll') }}</p>
            <p class="mt-1 [overflow-wrap:anywhere]">{{ h.explanation }} {{ t('org.payouts.money.heldUntil') }}</p>
            <p class="mt-1 text-mute">{{ t('org.payouts.money.heldSince', { date: day(h.held_at) }) }} · <NuxtLink :to="localePath('/support')" class="font-semibold text-ink underline underline-offset-2">{{ t('org.payouts.money.support') }}</NuxtLink></p>
          </div>
        </li>
      </ul>

      <p v-if="!data.balances.length" class="rounded-card bg-surface p-4 text-sm text-mute ring-1 ring-sep sm:p-5">{{ t('org.payouts.money.empty', { days: data.hold_days }) }}</p>

      <ul v-else class="space-y-4">
        <li v-for="b in data.balances" :key="`${b.country}-${b.currency}`" class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <div class="flex items-center gap-3 border-b border-sep px-4 py-3 sm:px-5">
            <UiFlag :country="b.country" class="!h-5 !w-7 shrink-0 !rounded-[0.25rem]" />
            <h4 class="min-w-0 flex-1 truncate text-sm font-semibold text-mute">{{ country(b.country) }} · {{ b.currency }}</h4>
          </div>

          <div class="px-4 py-4 sm:px-5">
            <p class="text-sm text-mute">{{ t('org.payouts.money.available') }}</p>
            <p class="mt-0.5 font-display text-3xl font-semibold tabular-nums [overflow-wrap:anywhere]" :class="b.available < 0 ? 'text-warn' : ''">{{ money(b.available, b.currency) }}</p>
            <p v-if="next(b)" class="mt-1 text-sm" :class="tones[next(b)!.tone]">
              {{ next(b)!.text }}
              <NuxtLink v-if="next(b)!.link" :to="accounts" class="ml-1 inline-flex items-center gap-0.5 font-semibold text-ink underline-offset-2 hover:underline">{{ t('org.payouts.money.setUp') }} <ArrowRight class="h-3.5 w-3.5" aria-hidden /></NuxtLink>
            </p>

            <dl class="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
              <div class="min-w-0 rounded-ctl bg-canvas px-3 py-2 ring-1 ring-sep">
                <dt class="text-xs font-medium text-mute">{{ t('org.payouts.money.upcoming') }}</dt>
                <dd class="truncate font-semibold tabular-nums">{{ money(b.upcoming, b.currency) }}</dd>
                <dd v-if="b.next_release_at" class="truncate text-xs text-mute">{{ t('org.payouts.money.upcomingNext', { date: day(b.next_release_at) }) }}</dd>
              </div>
              <div class="min-w-0 rounded-ctl bg-canvas px-3 py-2 ring-1 ring-sep">
                <dt class="text-xs font-medium text-mute">{{ t('org.payouts.money.inTransit') }}</dt>
                <dd class="truncate font-semibold tabular-nums">{{ money(b.in_transit, b.currency) }}</dd>
              </div>
              <div class="min-w-0 rounded-ctl bg-canvas px-3 py-2 ring-1 ring-sep">
                <dt class="text-xs font-medium text-mute">{{ t('org.payouts.money.paidOut') }}</dt>
                <dd class="truncate font-semibold tabular-nums">{{ money(b.paid_out, b.currency) }}</dd>
              </div>
            </dl>
            <p v-if="b.on_hold" class="mt-2 text-sm text-mute">{{ t('org.payouts.money.onHold', { amount: money(b.on_hold, b.currency) }) }}</p>
            <p v-if="b.held" class="mt-2 text-sm text-warn">{{ t('org.payouts.money.held', { amount: money(b.held, b.currency) }) }}</p>
            <p v-if="b.disputed" class="mt-2 text-sm text-mute">{{ t('org.payouts.money.disputed', { amount: money(b.disputed, b.currency) }) }}</p>
          </div>

          <div v-if="b.held_events.length" class="border-t border-sep">
            <p class="flex items-center gap-2 px-4 pt-3 text-sm font-semibold sm:px-5"><HandCoins class="h-4 w-4 text-warn" aria-hidden /> {{ t('org.payouts.money.heldEvents') }}</p>
            <ul class="pb-1">
              <li v-for="e in b.held_events" :key="e.event_id" class="flex flex-col gap-0.5 px-4 py-2 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                <span class="min-w-0 flex-1"><span class="block truncate font-medium">{{ e.title }}</span><span class="block text-sm text-mute">{{ t('org.payouts.money.orders', { n: e.orders }, e.orders) }}</span></span>
                <span class="shrink-0 font-semibold tabular-nums">{{ money(e.amount, b.currency) }}</span>
              </li>
            </ul>
          </div>

          <!-- Where the coming money comes from, soonest first. -->
          <div v-if="b.upcoming_events.length" class="border-t border-sep">
            <p class="flex items-center gap-2 px-4 pt-3 text-sm font-semibold sm:px-5"><CalendarClock class="h-4 w-4 text-mute" aria-hidden /> {{ t('org.payouts.money.events') }}</p>
            <ul class="pb-1">
              <li
                v-for="e in openEvents.has(b.country) ? b.upcoming_events : b.upcoming_events.slice(0, MAX_EVENTS)"
                :key="e.event_id"
                class="flex flex-col gap-0.5 px-4 py-2 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
              >
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-medium">{{ e.title }}</span>
                  <span class="block text-sm text-mute">{{ e.cancelled ? t('org.payouts.money.cancelled') : t('org.payouts.money.releases', { date: day(e.release_at!) }) }} · {{ t('org.payouts.money.orders', { n: e.orders }, e.orders) }}</span>
                </span>
                <span class="shrink-0 font-semibold tabular-nums" :class="e.cancelled ? 'text-mute line-through' : ''">{{ money(e.amount, b.currency) }}</span>
              </li>
            </ul>
            <button
              v-if="b.upcoming_events.length > MAX_EVENTS"
              type="button"
              class="w-full border-t border-sep px-4 py-2.5 text-left text-sm font-semibold hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink sm:px-5"
              :aria-expanded="openEvents.has(b.country)"
              @click="toggleEvents(b.country)"
            >
              {{ openEvents.has(b.country) ? t('org.payouts.history.hide') : t('org.payouts.money.allEvents', { n: b.upcoming_events.length }) }}
            </button>
          </div>
        </li>
      </ul>
      <p v-if="data.balances.length" class="mt-3 px-0.5 text-sm text-mute">{{ t('org.payouts.money.how', { days: data.hold_days }) }}</p>
    </template>
  </section>
  <p v-else class="rounded-card bg-surface p-4 text-sm text-mute ring-1 ring-sep">{{ t('org.payouts.money.ownerOnly') }}</p>
</template>
