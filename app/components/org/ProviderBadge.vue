<script setup lang="ts">
import type { ApiPayoutSetup } from '~/utils/api'

// Which payment company holds the organizer's payout account. Shows the company's own mark where we
// have one; a new provider needs a name here and, optionally, its mark.
type Provider = NonNullable<ApiPayoutSetup['provider']>
const props = defineProps<{ provider: Provider }>()
const { t } = useI18n()
const names: Record<Provider, string> = { STRIPE: 'Stripe', XENDIT: 'Xendit', PAYSTACK: 'Paystack', STARTBUTTON: 'StartButton' }
// Single-path marks on a 24×24 grid, with the brand's own colour.
const marks: Partial<Record<Provider, { color: string; path: string }>> = {
  STRIPE: { color: '#635BFF', path: 'M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z' },
}
const name = computed(() => names[props.provider])
const mark = computed(() => marks[props.provider])
</script>

<template>
  <span class="inline-flex max-w-full items-center gap-1.5 rounded-tag bg-tint px-2 py-0.5 text-xs font-semibold text-ink-2" :title="t('org.payouts.setup.provider', { provider: name })">
    <svg v-if="mark" viewBox="0 0 24 24" class="h-3 w-3 shrink-0" :fill="mark.color" aria-hidden="true"><path :d="mark.path" /></svg>
    <span class="sr-only">{{ t('org.payouts.setup.provider', { provider: '' }) }}</span>{{ name }}
  </span>
</template>
