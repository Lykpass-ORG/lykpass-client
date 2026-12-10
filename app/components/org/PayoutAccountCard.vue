<script setup lang="ts">
import { Banknote, Lock, RefreshCw } from 'lucide-vue-next'
import type { PayoutSetupStatus } from '~/utils/api'

// The organizer's payout account: where it stands at the payment provider, and the one next step.
// Identity and bank details are entered on the provider's own pages; this card only sends people there.
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { can, workspace } = useOrgRole()
const { setup, load, refresh, link, clear } = usePayouts()

const allowed = computed(() => can('payouts.manage'))
const loadFailed = ref(false)
const busy = ref(false)
const failToast = (e: unknown) => toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })

/* ---- going to the provider ---- */
const dlg = ref(false)
const agree = ref(false)
const go = async (acceptedVersion?: string) => {
  if (busy.value) return
  busy.value = true
  try {
    const { url, by_email } = await link(acceptedVersion)
    // The browser leaves for the provider, so `busy` stays on until the page is gone.
    if (url) return window.location.assign(url)
    // No page to go to (Xendit): the provider emails an invitation and the account is read at once.
    dlg.value = false
    await load()
    busy.value = false
    const status = setup.value?.status
    if (status === 'ACTIVE' || status === 'IN_REVIEW') toast.push(t(`org.payouts.setup.back.${status}`), { tone: 'ok' })
    else if (by_email) toast.push(t('org.payouts.setup.invited', { provider: provider.value }), { tone: 'ok' })
  } catch (e) { busy.value = false; failToast(e) }
}
// The terms are agreed to once per version; after that the button goes straight to the provider.
const start = () => { if (setup.value?.terms.accepted) void go(); else { agree.value = false; dlg.value = true } }
const check = async () => { busy.value = true; try { await refresh() } catch (e) { failToast(e) } finally { busy.value = false } }

/* ---- loading, and landing back from the provider (?setup=return | refresh) ---- */
const fetchSetup = async (fresh = false) => {
  loadFailed.value = false
  try { await (fresh ? refresh() : load()) } catch { loadFailed.value = true }
}
const landed = async () => {
  const back = route.query.setup
  if (back !== 'return' && back !== 'refresh') return void fetchSetup()
  await router.replace({ query: { ...route.query, setup: undefined } })
  await fetchSetup(back === 'return')
  if (!setup.value) return
  if (back === 'refresh') return start() // the link had expired: fetch a new one
  const key = `org.payouts.setup.back.${setup.value.status}`
  if (['ACTIVE', 'IN_REVIEW', 'ACTION_REQUIRED'].includes(setup.value.status)) toast.push(t(key), { tone: setup.value.status === 'ACTION_REQUIRED' ? 'warn' : 'ok' })
}
// Loads for an owner, and again when they switch to another organizer.
watch([() => workspace.value?.organizer_id, allowed], () => { clear(); if (allowed.value) void landed() }, { immediate: true })

/* ---- what to show ---- */
type Tone = 'ok' | 'warn' | 'bad' | 'mute'
const views: Record<PayoutSetupStatus, { tone: Tone; text: string; action?: 'addAccount' | 'continue' | 'update' | 'check' | 'support'; badge?: string }> = {
  NOT_STARTED: { tone: 'warn', text: 'org.payouts.accountMissing', action: 'addAccount' },
  ACTION_REQUIRED: { tone: 'warn', text: 'org.payouts.setup.s.ACTION_REQUIRED', action: 'continue' },
  IN_REVIEW: { tone: 'mute', text: 'org.payouts.setup.s.IN_REVIEW', action: 'check', badge: 'org.payouts.setup.inReview' },
  ACTIVE: { tone: 'ok', text: 'org.payouts.accountVerified', action: 'update', badge: 'org.payouts.verified' },
  REJECTED: { tone: 'bad', text: 'org.payouts.setup.s.REJECTED', action: 'support', badge: 'org.payouts.setup.notApproved' },
}
const view = computed(() => {
  if (!allowed.value) return { tone: 'mute' as Tone, text: t('org.payouts.setup.ownerOnly') }
  if (!setup.value) return null
  if (!setup.value.available && setup.value.status === 'NOT_STARTED') return { tone: 'mute' as Tone, text: t('org.payouts.setup.unavailable') }
  const v = views[setup.value.status]
  return { ...v, text: t(v.text), badge: v.badge && t(v.badge) }
})
const deadline = computed(() => (setup.value?.status === 'ACTION_REQUIRED' && setup.value.requirements_deadline ? fmtDate(setup.value.requirements_deadline, { day: 'numeric', month: 'long' }) : ''))
const provider = computed(() => ({ STRIPE: 'Stripe', XENDIT: 'Xendit', PAYSTACK: 'Paystack', STARTBUTTON: 'StartButton' })[setup.value?.provider ?? 'STRIPE'])
// Stripe names its agreement; the others have plain terms and conditions.
const agreementKey = computed(() => (setup.value?.provider === 'STRIPE' ? 'org.payouts.setup.agreementLink' : 'org.payouts.setup.providerTermsLink'))
const tones: Record<Tone, string> = { ok: 'bg-ok-tint text-ok', warn: 'bg-warn-tint text-warn', bad: 'bg-bad-tint text-bad', mute: 'bg-line text-mute' }
const actionLabel = (a: string) => (a === 'addAccount' ? t('org.payouts.addAccount') : t(`org.payouts.setup.a.${a}`))
</script>

<template>
  <section class="flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface p-5 ring-1 ring-sep" aria-labelledby="acc-h" :aria-busy="allowed && !view && !loadFailed">
    <div class="flex min-w-0 flex-1 basis-64 items-start gap-3">
      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl" :class="tones[view?.tone ?? 'mute']"><Banknote class="h-5 w-5" aria-hidden /></span>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 id="acc-h" class="font-semibold">{{ t('org.payouts.account') }}</h3><OrgProviderBadge v-if="allowed && setup?.provider" :provider="setup.provider" /></div>
        <p v-if="loadFailed" class="text-sm text-mute" role="alert">{{ t('org.payouts.setup.loadError') }}</p>
        <template v-else-if="view"><p class="text-sm text-mute">{{ view.text }}</p><p v-if="deadline" class="mt-0.5 text-sm font-medium text-warn">{{ t('org.payouts.setup.deadline', { date: deadline }) }}</p></template>
        <span v-else class="mt-1.5 block h-4 w-56 max-w-full animate-pulse rounded bg-line" />
      </div>
    </div>

    <UiAppButton v-if="loadFailed" variant="soft" @click="fetchSetup()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
    <div v-else-if="view && 'action' in view" class="flex max-w-full flex-wrap items-center gap-3">
      <span v-if="view.badge" class="rounded-tag px-3 py-1.5 text-sm font-semibold" :class="tones[view.tone]">{{ view.badge }}</span>
      <UiAppButton v-if="view.action === 'support'" variant="outline" :to="localePath('/support')">{{ actionLabel(view.action) }}</UiAppButton>
      <UiAppButton v-else-if="view.action === 'check'" variant="outline" :disabled="busy" @click="check"><RefreshCw class="h-4 w-4" :class="busy ? 'animate-spin' : ''" aria-hidden /> {{ actionLabel(view.action) }}</UiAppButton>
      <UiAppButton v-else-if="view.action" :variant="view.action === 'update' ? 'outline' : 'brand'" :disabled="busy" @click="start">{{ actionLabel(view.action) }}</UiAppButton>
    </div>

    <Teleport to="body">
      <div v-if="dlg && setup" class="fixed inset-0 z-[85] grid place-items-end bg-night/50 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pa-h" @click.self="dlg = false" @keydown.esc="dlg = false">
        <div class="w-full max-w-md rounded-t-panel bg-surface p-6 shadow-lift sm:rounded-panel">
          <h2 id="pa-h" class="font-display text-2xl font-semibold">{{ t('org.payouts.dlgTitle') }}</h2>
          <p class="mt-2 flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('org.payouts.dlgText') }}</p>
          <label class="mt-5 flex items-start gap-3 text-sm">
            <input v-model="agree" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
            <i18n-t keypath="org.payouts.setup.agree" tag="span" scope="global" class="min-w-0 [overflow-wrap:anywhere]">
              <template #terms><a :href="setup.terms.platform_terms_url" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.payouts.setup.termsLink') }}</a></template>
              <template #agreement><a :href="setup.terms.provider_agreement_url ?? undefined" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t(agreementKey, { provider }) }}</a></template>
              <template #privacy><a :href="setup.terms.provider_privacy_url ?? undefined" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.payouts.setup.privacyLink', { provider }) }}</a></template>
            </i18n-t>
          </label>
          <div class="mt-6 flex gap-3">
            <UiAppButton variant="soft" block :disabled="busy" @click="dlg = false">{{ t('common.cancel') }}</UiAppButton>
            <UiAppButton block :disabled="!agree || busy" @click="go(setup.terms.version)">{{ t('org.payouts.continue') }}</UiAppButton>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>
