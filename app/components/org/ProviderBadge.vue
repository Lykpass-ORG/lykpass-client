<script setup lang="ts">
import type { ApiPayoutSetup } from '~/utils/api'

// Which payment company holds the organizer's payout account. Shows the company's own mark where we
// have one, on a soft tint of its brand colour; a new provider needs a name here and, optionally, its mark.
type Provider = NonNullable<ApiPayoutSetup['provider']>
const props = defineProps<{ provider: Provider }>()
const { t } = useI18n()
const names: Record<Provider, string> = { STRIPE: 'Stripe', XENDIT: 'Xendit', PAYSTACK: 'Paystack', STARTBUTTON: 'StartButton' }
// The brand's own mark and colour, as each company publishes it. `box` is the mark's own drawing area.
const marks: Partial<Record<Provider, { color: string; box: string; path: string }>> = {
  STRIPE: { color: '#635BFF', box: '0 0 24 24', path: 'M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z' },
  // Xendit's X mark, as published on Simple Icons.
  XENDIT: { color: '#4573FF', box: '0 0 24 24', path: 'M11.781 2.743H7.965l-5.341 9.264 5.341 9.263-1.312 2.266L0 12.007 6.653.464h6.454l-1.326 2.279Zm-5.128 2.28 1.312-2.28L9.873 6.03 8.561 8.296 6.653 5.023Zm9.382-2.28 1.312 2.28L7.965 21.27l-1.312-2.279 9.382-16.248Zm-5.128 20.793 1.298-2.279h3.83L14.1 17.931l1.312-2.267 1.926 3.337 4.038-6.994-5.341-9.264L17.347.464 24 12.007l-6.653 11.529h-6.44Z' },
  // Paystack's stacked bars, from the logo on paystack.com.
  PAYSTACK: { color: '#00C3F7', box: '0 2.66 24.95 24.65', path: 'M22.32 2.663H1.306C.594 2.663 0 3.263 0 3.985v2.37c0 .74.594 1.324 1.307 1.324h21.012c.73 0 1.307-.602 1.324-1.323V4.002c0-.738-.594-1.34-1.323-1.34zm0 13.192H1.306a1.3 1.3 0 00-.924.388 1.33 1.33 0 00-.383.935v2.37c0 .74.594 1.323 1.307 1.323h21.012c.73 0 1.307-.584 1.324-1.322v-2.371c0-.739-.594-1.323-1.323-1.323zm-9.183 6.58H1.307c-.347 0-.68.139-.924.387a1.33 1.33 0 00-.383.935v2.37c0 .74.594 1.323 1.307 1.323H13.12c.73 0 1.307-.6 1.307-1.322v-2.371a1.29 1.29 0 00-1.29-1.323zM23.643 9.258H1.307c-.347 0-.68.14-.924.387a1.33 1.33 0 00-.383.936v2.37c0 .739.594 1.323 1.307 1.323h22.32c.73 0 1.306-.601 1.306-1.323v-2.37a1.301 1.301 0 00-1.29-1.323z' },
}
const name = computed(() => names[props.provider])
const mark = computed(() => marks[props.provider])
// A whisper of the brand's colour behind its mark; providers without a mark keep the neutral tint.
const tint = computed(() => (mark.value ? { backgroundColor: `color-mix(in srgb, ${mark.value.color} 14%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${mark.value.color} 28%, transparent)` } : undefined))
</script>

<template>
  <span class="inline-flex max-w-full items-center gap-1.5 rounded-tag px-2 py-0.5 text-xs font-semibold text-ink-2" :class="mark ? '' : 'bg-tint'" :style="tint" :title="t('org.payouts.setup.provider', { provider: name })">
    <svg v-if="mark" :viewBox="mark.box" class="h-3 w-3 shrink-0" :fill="mark.color" aria-hidden="true"><path :d="mark.path" /></svg>
    <span class="sr-only">{{ t('org.payouts.setup.provider', { provider: '' }) }}</span>{{ name }}
  </span>
</template>
