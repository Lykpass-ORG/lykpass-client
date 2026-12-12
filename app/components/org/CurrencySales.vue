<script setup lang="ts">
import { ChevronDown, ChevronRight, Wallet } from 'lucide-vue-next'
import type { MyEventSummary } from '~/composables/useMyEvents'

// Ticket sales for an organizer who sells in more than one currency: one row each, all in view at
// once, opening to the events that brought in the most. Amounts are never added up or converted.
const props = defineProps<{ sales: MyEventSummary['sales']; tickets: number; events: number; allEvents: number }>()
const { t } = useI18n()
const orgPath = useOrgPath()
const { can } = useOrgRole()

// All closed at first: the point is seeing every currency at a glance.
const open = ref(new Set<string>())
const toggle = (currency: string) => {
  const next = new Set(open.value)
  if (!next.delete(currency)) next.add(currency)
  open.value = next
}
const rows = computed(() => props.sales.map((s) => ({
  ...s,
  name: currencyName(s.currency),
  flag: currencyFlag(s.currency),
  amount: fmtNaira(s.gross, s.currency),
  note: [
    s.tickets ? t('org.count.ticketsSold', { n: fmtNumber(s.tickets) }, s.tickets) : t('orgEvents.dash.currencies.none'),
    s.events ? t('org.count.events', { n: fmtNumber(s.events) }, s.events).replace(' ', '\u00A0') : '',
  ].filter(Boolean).join(' · '),
  more: Math.max(0, s.sellers - s.topEvents.length),
  // How much of this currency's sales each event is. Free events sell tickets and bring in nothing.
  top: s.topEvents.map((e) => ({ ...e, amount: fmtNaira(e.gross, s.currency), pct: s.gross ? (e.gross / s.gross) * 100 : 0 })),
})))
</script>

<template>
  <section class="dash-in overflow-hidden rounded-card bg-surface text-ink ring-1 ring-sep" aria-labelledby="cur-h">
    <header class="p-5 sm:p-6">
      <p class="flex items-center gap-2 text-[0.82rem] text-mute"><Wallet class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('org.dashboard.gross') }}</p>
      <h2 id="cur-h" class="mt-2 font-display text-3xl font-semibold leading-tight">{{ t('orgEvents.dash.currencies.title', { n: fmtNumber(sales.length) }) }}</h2>
      <p class="mt-1 text-[0.9rem] text-mute">{{ t('org.dashboard.grossNote', { tickets: t('org.count.tickets', { n: fmtNumber(tickets) }, tickets), events: t('org.count.events', { n: fmtNumber(events) }, events) }) }}. {{ t('orgEvents.dash.currencies.apart') }}</p>
    </header>

    <ul>
      <li v-for="r in rows" :key="r.currency" class="border-t border-sep">
        <component
          :is="r.top.length ? 'button' : 'div'"
          :type="r.top.length ? 'button' : undefined"
          class="flex w-full items-center gap-3.5 px-5 py-4 text-left sm:gap-4 sm:px-6"
          :class="r.top.length ? 'transition-colors hover:bg-tint/70 active:bg-tint/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink' : ''"
          :aria-expanded="r.top.length ? open.has(r.currency) : undefined"
          :aria-controls="r.top.length ? `cur-${r.currency}` : undefined"
          @click="r.top.length && toggle(r.currency)"
        >
          <UiFlag v-if="r.flag" :country="r.flag" class="!h-6 !w-8 shrink-0 self-start !rounded-[0.25rem] max-sm:mt-0.5 sm:self-center" />
          <span v-else class="grid h-6 w-8 shrink-0 place-items-center self-start rounded-[0.25rem] bg-tint text-xs font-semibold text-mute sm:self-center" aria-hidden="true">{{ currencySymbol(r.currency) }}</span>
          <!-- On phones the amount sits under the name. A long one gets smaller rather than breaking. -->
          <span class="flex min-w-0 flex-1 flex-col [container-type:inline-size] sm:flex-row sm:items-center sm:gap-6">
            <span class="min-w-0 sm:flex-1">
              <span class="block font-medium [overflow-wrap:anywhere]"><span class="inline-block first-letter:uppercase">{{ r.name }}</span> <span class="text-mute">{{ r.currency }}</span></span>
              <span class="hidden text-sm text-mute sm:block">{{ r.note }}</span>
            </span>
            <span class="tabular mt-1 whitespace-nowrap font-display font-semibold leading-tight sm:mt-0 sm:text-right" :class="r.gross ? '' : 'text-mute'" :style="{ fontSize: `min(1.875rem, calc(100cqw / ${r.amount.length} * 2.1))` }">{{ r.amount }}</span>
            <span class="mt-0.5 text-sm text-mute sm:hidden">{{ r.note }}</span>
          </span>
          <ChevronDown v-if="r.top.length" class="h-5 w-5 shrink-0 text-mute transition-transform duration-200 motion-reduce:transition-none" :class="open.has(r.currency) ? 'rotate-180' : ''" :stroke-width="1.5" aria-hidden />
          <span v-else class="w-5 shrink-0 max-sm:hidden" aria-hidden="true" />
        </component>

        <div v-if="r.top.length" :id="`cur-${r.currency}`" class="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none" :class="open.has(r.currency) ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'" :inert="!open.has(r.currency)">
          <div class="min-h-0 overflow-hidden">
            <div class="px-5 pb-5 sm:pl-[4.5rem] sm:pr-[3.75rem]">
              <h3 class="text-[0.82rem] font-semibold text-mute">{{ t('orgEvents.dash.currencies.top') }}</h3>
              <ul class="mt-1">
                <li v-for="e in r.top" :key="e.id">
                  <NuxtLink :to="orgPath(`/organizer/events/${e.slug}`)" class="group block rounded-tag py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
                    <span class="flex items-baseline gap-4 text-[0.93rem]">
                      <span class="min-w-0 flex-1 truncate underline-offset-4 group-hover:underline">{{ e.title }}</span>
                      <span class="tabular shrink-0 font-semibold">{{ e.amount }}</span>
                    </span>
                    <span class="mt-1.5 flex items-center gap-4">
                      <span class="h-1.5 min-w-0 flex-1 overflow-hidden rounded-tag bg-sep" aria-hidden="true"><span class="block h-full bg-brand" :style="{ width: `${e.pct}%` }" /></span>
                      <span class="tabular min-w-24 shrink-0 text-right text-sm text-mute">{{ t('org.count.tickets', { n: fmtNumber(e.sold) }, e.sold) }}</span>
                    </span>
                  </NuxtLink>
                </li>
              </ul>
              <p v-if="r.more" class="mt-1 text-sm text-mute">{{ t('orgEvents.dash.andMore', { n: fmtNumber(r.more) }, r.more) }}</p>
            </div>
          </div>
        </div>
      </li>
    </ul>

    <footer class="flex flex-wrap gap-x-6 border-t border-sep px-5 py-2.5 sm:px-6">
      <NuxtLink :to="orgPath('/organizer/events')" class="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">{{ t('orgEvents.dash.seeAllEvents', { n: fmtNumber(allEvents) }) }} <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink>
      <NuxtLink v-if="can('payouts.manage')" :to="orgPath('/organizer/payouts')" class="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">{{ t('orgEvents.dash.currencies.payouts') }} <ChevronRight class="h-4 w-4" aria-hidden /></NuxtLink>
    </footer>
  </section>
</template>
