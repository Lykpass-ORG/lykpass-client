<script setup lang="ts">
import { ArrowLeft, BadgeCheck, ShieldCheck, Wallet } from 'lucide-vue-next'
// Where the organizer is paid: setting up and changing payout accounts. Requesting money is on Payouts.
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.payoutAccounts')} · Lykpass` }))
const orgPath = useOrgPath()
const how = [
  { icon: ShieldCheck, key: 'private' },
  { icon: BadgeCheck, key: 'verified' },
  { icon: Wallet, key: 'request' },
] as const
</script>

<template>
  <div class="max-w-4xl space-y-8">
    <header>
      <NuxtLink :to="orgPath('/organizer/payouts')" class="-ml-1 mb-2 inline-flex min-h-10 items-center gap-1.5 rounded-ctl px-1 text-sm font-medium text-mute transition-colors hover:text-ink"><ArrowLeft class="h-4 w-4" aria-hidden /> {{ t('org.nav.payouts') }}</NuxtLink>
      <h2 class="font-display text-3xl font-semibold">{{ t('org.nav.payoutAccounts') }}</h2>
      <p class="mt-1 text-mute">{{ t('org.payouts.accounts.intro') }}</p>
    </header>

    <!-- Step 1 is proving who gets paid (Didit); step 2, the accounts, opens once that is approved. -->
    <div class="space-y-4">
      <OrgIdentityCheck />
      <OrgPayoutAccountCard />
    </div>

    <section aria-labelledby="how-h">
      <h3 id="how-h" class="mb-3 px-0.5 font-display text-xl font-semibold">{{ t('org.payouts.accounts.how.title') }}</h3>
      <ul class="grid gap-3 sm:grid-cols-3">
        <li v-for="h in how" :key="h.key" class="flex gap-3 rounded-card bg-surface p-4 ring-1 ring-sep sm:flex-col">
          <span class="grid h-9 w-9 shrink-0 place-items-center rounded-ctl bg-tint text-ink-2"><component :is="h.icon" class="h-[1.125rem] w-[1.125rem]" aria-hidden /></span>
          <p class="text-sm text-mute"><span class="block font-semibold text-ink">{{ t(`org.payouts.accounts.how.${h.key}.title`) }}</span>{{ t(`org.payouts.accounts.how.${h.key}.text`) }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>
