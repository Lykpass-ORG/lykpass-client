<script setup lang="ts">
// What an organizer agrees to before a payout account is opened. The API links here from the consent
// dialog and stores the version each organizer accepted, so VERSION must match `CURRENT_VERSION` in
// lykpass-api (app/modules/payouts/terms.py). Change the wording → bump both.
const VERSION = '2026-12-11'
const sections = ['scope', 'account', 'timing', 'deductions', 'refunds', 'holds', 'taxes', 'consent', 'changes', 'contact'] as const
const providerDocs = [
  { key: 'agreement', href: 'https://stripe.com/connect-account/legal/full' },
  { key: 'privacy', href: 'https://stripe.com/privacy' },
  { key: 'xenditTerms', href: 'https://www.xendit.co/en/terms-and-conditions/' },
  { key: 'xenditPrivacy', href: 'https://www.xendit.co/en/privacy-policy/' },
  { key: 'paystackTerms', href: 'https://paystack.com/terms' },
  { key: 'paystackPrivacy', href: 'https://paystack.com/terms#privacy' },
]
const { t } = useI18n()
const localePath = useLocalePath()
// The German title carries a soft hyphen for the heading on phones; search results get it without.
usePageSeo(() => ({ title: `${t('legal.payoutTerms.title').replace(/\u00ad/g, '')} · Lykpass`, description: t('legal.payoutTerms.description'), type: 'article' }))
</script>

<template>
  <article class="mx-auto max-w-3xl px-5 pt-10 sm:px-8">
    <h1 class="border-b-2 border-ink pb-4 font-display text-4xl font-semibold hyphens-auto [overflow-wrap:anywhere] sm:text-5xl">{{ t('legal.payoutTerms.title') }}</h1>
    <p class="meta mt-3">{{ t('legal.payoutTerms.version', { version: VERSION }) }}</p>
    <p class="mt-3 text-lg text-mute">{{ t('legal.payoutTerms.intro') }}</p>

    <ol class="mt-10 divide-y divide-line border-y border-line">
      <li v-for="(s, i) in sections" :key="s" class="py-6">
        <h2 :id="s" class="font-display text-2xl font-semibold">{{ i + 1 }}. {{ t(`legal.payoutTerms.s.${s}.title`) }}</h2>
        <p class="mt-2 leading-relaxed">{{ t(`legal.payoutTerms.s.${s}.body`) }}</p>
        <template v-if="s === 'account'">
          <p class="mt-3 text-sm text-mute">{{ t('legal.payoutTerms.providerDocs') }}</p>
          <ul class="mt-1 space-y-1 text-sm">
            <li v-for="d in providerDocs" :key="d.key"><a :href="d.href" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t(`legal.payoutTerms.${d.key}`) }}</a></li>
          </ul>
        </template>
        <UiAppButton v-if="s === 'contact'" class="mt-4" variant="outline" :to="localePath('/support')">{{ t('legal.payoutTerms.help') }}</UiAppButton>
      </li>
    </ol>
  </article>
</template>
