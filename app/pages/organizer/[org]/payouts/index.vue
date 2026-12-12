<script setup lang="ts">
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.payouts')} · Lykpass` }))
const route = useRoute()
const orgPath = useOrgPath()
// Coming back from the payment provider to the old address: setup lives on Payout accounts now.
if (route.query.setup) navigateTo(orgPath({ path: '/organizer/payouts/accounts', query: route.query as Record<string, string> }), { replace: true })
// Where the money goes, what is owed (per country and currency) and what was paid. Payouts go out
// by themselves (lykpass-api app/modules/payouts/earnings.py); nothing on this page moves money.
</script>

<template>
  <div class="max-w-4xl space-y-8">
    <header><h2 class="font-display text-3xl font-semibold">{{ t('org.nav.payouts') }}</h2><p class="mt-1 text-mute">{{ t('org.payouts.intro') }}</p></header>
    <OrgPayoutDestinations />
    <OrgPayoutBalances />
    <OrgPayoutDisputes />
    <OrgPayoutHistory />
  </div>
</template>
