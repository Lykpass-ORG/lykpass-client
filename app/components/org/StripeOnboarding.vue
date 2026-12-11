<script setup lang="ts">
import { Loader2, Lock, X } from 'lucide-vue-next'
import type { StripeConnectInstance } from '@stripe/connect-js'
import type { ApiPayoutSession } from '~/utils/api'

// Stripe's onboarding form, shown inside Lykpass (Connect embedded components) so it is in the language of
// the page and the theme of the app; Stripe's own pages would follow the browser's language instead.
// Identity and bank details go from this form straight to Stripe: Lykpass never sees them.
// `start` is the first session (the terms were agreed to when it was asked for); every later secret the
// form asks for is a new session. Closing it, or finishing, emits `exit`: the row then reads the account again.
// If the form can't load, `fallback` sends them to Stripe's own pages instead.
const props = defineProps<{ country: string; start: ApiPayoutSession }>()
const emit = defineEmits<{ exit: []; fallback: [] }>()
const { t, locale } = useI18n()
const payouts = usePayouts()

const host = ref<HTMLElement | null>(null)
const loading = ref(true)
const failed = ref(false)
let connect: StripeConnectInstance | null = null
let observer: MutationObserver | null = null

// Stripe's locales are regional; these are the closest to how Lykpass writes each language.
const STRIPE_LOCALES: Record<string, string> = { en: 'en-GB', fr: 'fr-FR', es: 'es-ES', de: 'de-DE' }
const stripeLocale = () => STRIPE_LOCALES[String(locale.value)] ?? 'en-GB'

/** The app's colours as they are right now (light or dark), for the form inside Stripe's frame. */
const appearance = () => {
  // Read where the form sits (this sheet), so its background is exactly the sheet's.
  const from = host.value ?? document.documentElement
  const css = getComputedStyle(from)
  const v = (name: string) => css.getPropertyValue(name).trim() || undefined
  return {
    overlays: 'dialog' as const,
    variables: {
      colorPrimary: v('--brand'),
      colorBackground: v('--surface'),
      colorText: v('--ink'),
      colorSecondaryText: v('--mute'),
      colorDanger: v('--bad'),
      borderRadius: '10px',
    },
  }
}

const close = () => emit('exit')

onMounted(async () => {
  let first: string | null = props.start.client_secret
  try {
    const { loadConnectAndInitialize } = await import('@stripe/connect-js')
    connect = loadConnectAndInitialize({
      publishableKey: props.start.publishable_key,
      // Single use: the first is the one just made; any later one is asked for afresh.
      fetchClientSecret: async () => {
        if (first) { const s = first; first = null; return s }
        return (await payouts.session(props.country)).client_secret
      },
      locale: stripeLocale(),
      appearance: appearance(),
    })
    const form = connect.create('account-onboarding')
    form.setOnExit(close)
    form.setOnLoaderStart(() => { loading.value = false })
    form.setOnLoadError(() => { loading.value = false; failed.value = true })
    host.value?.appendChild(form)
    // Follow the theme switch while the form is open.
    observer = new MutationObserver(() => connect?.update({ appearance: appearance() }))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  } catch {
    loading.value = false
    failed.value = true
  }
})
watch(locale, () => connect?.update({ locale: stripeLocale() }))
onBeforeUnmount(() => { observer?.disconnect(); connect?.logout().catch(() => {}) })
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[85] flex items-end justify-center bg-night/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="stripe-onb-h" @keydown.esc="close">
      <div class="flex h-[94dvh] w-full max-w-2xl flex-col rounded-t-panel bg-surface shadow-lift sm:h-[88dvh] sm:rounded-panel">
        <div class="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" aria-hidden="true" />
        <header class="flex shrink-0 items-start gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-6">
          <UiFlag :country="country" class="mt-1 !h-6 !w-8 !rounded-[0.35rem]" />
          <div class="min-w-0 flex-1">
            <h2 id="stripe-onb-h" class="font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ t('org.payouts.embed.title') }}</h2>
            <p class="mt-1 flex items-start gap-1.5 text-sm text-mute"><Lock class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {{ t('org.payouts.embed.note') }}</p>
          </div>
          <button type="button" class="-mr-1.5 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" :aria-label="t('common.close')" @click="close"><X class="h-5 w-5" aria-hidden /></button>
        </header>
        <div class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6">
          <p v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-mute" role="status"><Loader2 class="h-4 w-4 animate-spin" aria-hidden /> {{ t('org.payouts.embed.loading') }}</p>
          <div v-if="failed" class="flex flex-col items-center gap-4 py-16 text-center" role="alert">
            <p class="text-sm text-bad">{{ t('org.payouts.embed.failed') }}</p>
            <UiAppButton variant="outline" @click="emit('fallback')">{{ t('org.payouts.embed.onStripe') }}</UiAppButton>
          </div>
          <div ref="host" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
