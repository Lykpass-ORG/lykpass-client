<script setup lang="ts">
import { Lock, RefreshCw } from 'lucide-vue-next'
import type { ApiBank, ApiPayoutSetup, PayoutSetupStatus } from '~/utils/api'

// Payout setup in one country: where it stands at that country's payment provider, and the one next step.
// Stripe and Xendit collect identity and bank details on their own pages; Paystack has none, so its bank
// account is typed here, checked by the bank to be in the organizer's name, and never stored by Lykpass.
// Outside the organizer's own country, nothing is opened before the owner states they are established there.
const props = defineProps<{ setup: ApiPayoutSetup; autoStart?: boolean }>()
const emit = defineEmits<{ opened: [country: string] }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const toast = useToast()
const payouts = usePayouts()
const s = computed(() => props.setup)

const busy = ref(false)
const failToast = (e: unknown) => toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
const countryName = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }).of(s.value.country) ?? s.value.country)
const provider = computed(() => ({ STRIPE: 'Stripe', XENDIT: 'Xendit', PAYSTACK: 'Paystack', STARTBUTTON: 'StartButton' })[s.value.provider ?? 'STRIPE'])

/* ---- the dialog: terms, the establishment statement, and (Paystack) the bank account ---- */
const dlg = ref(false)
const agree = ref(false)
const established = ref(false)
const needsTerms = computed(() => !s.value.terms.accepted)
const needsStatement = computed(() => s.value.establishment_confirmation_required)
const bankForm = computed(() => s.value.collects_bank_details)
const banks = ref<ApiBank[] | null>(null)
const banksFailed = ref(false)
const bankCode = ref('')
const number = ref('')
const numberError = ref('')
const loadBanks = async () => {
  if (banks.value) return
  banksFailed.value = false
  try { banks.value = await payouts.banks(s.value.country) } catch { banksFailed.value = true }
}
// The paid bank's logo, from the same (cached) bank list the picker uses.
const paidLogo = computed(() => banks.value?.find((b) => b.name === s.value.bank_account?.bank_name)?.logo_url ?? null)
const ready = computed(() => (!needsTerms.value || agree.value) && (!needsStatement.value || established.value)
  && (!bankForm.value || (!!bankCode.value && /^\d{10}$/.test(number.value))))

const open = () => {
  agree.value = false; established.value = false; numberError.value = ''; number.value = ''
  if (bankForm.value) { bankCode.value = ''; void loadBanks() }
  // Nothing left to ask: the terms were agreed to and the provider has its own pages. Go straight there.
  if (!bankForm.value && !needsTerms.value && !needsStatement.value) return void go()
  dlg.value = true
}

const opened = (wasNew: boolean) => { if (wasNew) emit('opened', s.value.country) }

/** Stripe / Xendit: to the provider's own pages, or (Xendit) an emailed invitation. */
const go = async () => {
  if (busy.value) return
  busy.value = true
  const wasNew = s.value.status === 'NOT_STARTED'
  try {
    const { url, by_email } = await payouts.link(s.value.country, needsTerms.value ? s.value.terms.version : undefined, needsStatement.value)
    // The browser leaves for the provider, so `busy` stays on until the page is gone.
    if (url) return window.location.assign(url)
    dlg.value = false
    const now = await payouts.refresh(s.value.country)
    busy.value = false
    opened(wasNew)
    if (now.status === 'ACTIVE' || now.status === 'IN_REVIEW') toast.push(t(`org.payouts.setup.back.${now.status}`), { tone: 'ok' })
    else if (by_email) toast.push(t('org.payouts.setup.invited', { provider: provider.value }), { tone: 'ok' })
  } catch (e) { busy.value = false; failToast(e) }
}

/** Paystack: the bank says whose account it is; only the organizer's own is registered. */
const saveBank = async () => {
  if (busy.value || !ready.value) return
  busy.value = true
  numberError.value = ''
  const wasNew = s.value.status === 'NOT_STARTED'
  try {
    const now = await payouts.setBankAccount(s.value.country, {
      bank_code: bankCode.value, account_number: number.value,
      ...(needsTerms.value ? { accepted_terms_version: s.value.terms.version } : {}),
      ...(needsStatement.value ? { confirms_establishment: true } : {}),
    })
    dlg.value = false
    number.value = '' // never kept on the page longer than needed
    opened(wasNew)
    toast.push(now.bank_account ? t('org.payouts.bank.saved', { bank: now.bank_account.bank_name, last4: now.bank_account.last4 }) : t('org.payouts.bank.savedPlain'), { tone: 'ok' })
  } catch (e) {
    // The bank's answer about the account shows by the field; anything else as a toast.
    if (isApiError(e) && ['PAYOUT_BANK_ACCOUNT_INVALID', 'PAYOUT_BANK_ACCOUNT_NAME_MISMATCH', 'PAYOUT_BANK_ACCOUNT_IN_USE', 'VALIDATION_ERROR'].includes(e.code)) numberError.value = e.message
    else failToast(e)
  } finally { busy.value = false }
}
const submit = () => (bankForm.value ? saveBank() : go())
// Escape closes an open bank list first (it listens on the document, after this dialog), then the dialog.
const listOpen = () => !!document.querySelector('[role=combobox][aria-expanded=true]')
const check = async () => { busy.value = true; try { await payouts.refresh(s.value.country) } catch (e) { failToast(e) } finally { busy.value = false } }

// Landed back with an expired provider link: fetch a new one straight away.
onMounted(() => {
  if (props.autoStart) open()
  else if (bankForm.value && s.value.bank_account) void loadBanks() // for the paid bank's logo
})

/* ---- what to show ---- */
type Tone = 'ok' | 'warn' | 'bad' | 'mute'
type Action = 'addAccount' | 'continue' | 'update' | 'check' | 'support' | 'changeBank'
const views: Record<PayoutSetupStatus, { tone: Tone; text: string; action?: Action; badge?: string }> = {
  NOT_STARTED: { tone: 'warn', text: 'org.payouts.accountMissing', action: 'addAccount' },
  ACTION_REQUIRED: { tone: 'warn', text: 'org.payouts.setup.s.ACTION_REQUIRED', action: 'continue' },
  IN_REVIEW: { tone: 'mute', text: 'org.payouts.setup.s.IN_REVIEW', action: 'check', badge: 'org.payouts.setup.inReview' },
  ACTIVE: { tone: 'ok', text: 'org.payouts.accountVerified', action: 'update', badge: 'org.payouts.verified' },
  REJECTED: { tone: 'bad', text: 'org.payouts.setup.s.REJECTED', action: 'support', badge: 'org.payouts.setup.notApproved' },
}
const view = computed(() => {
  if (!s.value.available && s.value.status === 'NOT_STARTED') return { tone: 'mute' as Tone, text: t(s.value.home ? 'org.payouts.setup.unavailable' : 'org.payouts.countries.unavailable') }
  const v = views[s.value.status]
  let text = t(v.text)
  let action: Action | undefined = v.action
  if (bankForm.value) {
    // Paystack has nothing to continue on its side: the bank account is the setup.
    if (s.value.bank_account) text = t('org.payouts.bank.paidInto', { bank: s.value.bank_account.bank_name, last4: s.value.bank_account.last4 })
    if (action === 'continue' || action === 'update') action = 'changeBank'
    if (s.value.status === 'NOT_STARTED') text = t('org.payouts.bank.missing')
  }
  return { ...v, text, action, badge: v.badge && t(v.badge) }
})
const deadline = computed(() => (s.value.status === 'ACTION_REQUIRED' && s.value.requirements_deadline ? fmtDate(s.value.requirements_deadline, { day: 'numeric', month: 'long' }) : ''))
const agreementKey = computed(() => (s.value.provider === 'STRIPE' ? 'org.payouts.setup.agreementLink' : 'org.payouts.setup.providerTermsLink'))
const tones: Record<Tone, string> = { ok: 'bg-ok-tint text-ok', warn: 'bg-warn-tint text-warn', bad: 'bg-bad-tint text-bad', mute: 'bg-line text-mute' }
const actionLabel = (a: Action) => (a === 'addAccount' ? t(bankForm.value ? 'org.payouts.bank.add' : 'org.payouts.addAccount') : a === 'changeBank' ? t('org.payouts.bank.change') : t(`org.payouts.setup.a.${a}`))
const title = computed(() => (bankForm.value ? t('org.payouts.bank.title', { country: countryName.value }) : needsStatement.value ? t('org.payouts.countries.dlgTitle', { country: countryName.value }) : t('org.payouts.dlgTitle')))
const onNumber = (v: string) => { number.value = v.replace(/\D/g, '').slice(0, 10); numberError.value = '' }
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
    <div class="flex min-w-0 flex-1 basis-64 items-start gap-3">
      <span class="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-ctl" :class="tones[view.tone]"><UiFlag :country="s.country" plain /></span>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h4 class="font-semibold">{{ countryName }}</h4>
          <span v-if="s.home" class="rounded-tag bg-line px-2 py-0.5 text-xs font-semibold text-mute">{{ t('org.payouts.countries.home') }}</span>
          <OrgProviderBadge v-if="s.provider" :provider="s.provider" />
        </div>
        <p class="flex items-center gap-2 text-sm text-mute [overflow-wrap:anywhere]"><OrgBankLogo v-if="bankForm && s.bank_account" :name="s.bank_account.bank_name" :logo="paidLogo" /><span class="min-w-0">{{ view.text }}</span></p>
        <p v-if="deadline" class="mt-0.5 text-sm font-medium text-warn">{{ t('org.payouts.setup.deadline', { date: deadline }) }}</p>
      </div>
    </div>

    <div v-if="'action' in view" class="flex max-w-full flex-wrap items-center gap-3">
      <span v-if="view.badge" class="rounded-tag px-3 py-1.5 text-sm font-semibold" :class="tones[view.tone]">{{ view.badge }}</span>
      <UiAppButton v-if="view.action === 'support'" variant="outline" :to="localePath('/support')">{{ actionLabel(view.action) }}</UiAppButton>
      <UiAppButton v-else-if="view.action === 'check'" variant="outline" :disabled="busy" @click="check"><RefreshCw class="h-4 w-4" :class="busy ? 'animate-spin' : ''" aria-hidden /> {{ actionLabel(view.action) }}</UiAppButton>
      <UiAppButton v-else-if="view.action" :variant="['update', 'changeBank'].includes(view.action) ? 'outline' : 'brand'" :disabled="busy" @click="open">{{ actionLabel(view.action) }}</UiAppButton>
    </div>

    <Teleport to="body">
      <div v-if="dlg" class="fixed inset-0 z-[85] grid place-items-end bg-night/50 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" :aria-labelledby="`pa-h-${s.country}`" @click.self="dlg = false" @keydown.esc="!listOpen() && (dlg = false)">
        <form class="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-panel bg-surface p-6 shadow-lift sm:rounded-panel" @submit.prevent="submit">
          <h2 :id="`pa-h-${s.country}`" class="font-display text-2xl font-semibold [overflow-wrap:anywhere]">{{ title }}</h2>
          <p class="mt-2 flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ bankForm ? t('org.payouts.bank.dlgText') : t('org.payouts.dlgText') }}</p>

          <div v-if="bankForm" class="mt-5 space-y-4">
            <OrgBankSelect v-if="banks" v-model="bankCode" :banks="banks" :label="t('org.payouts.bank.bank')" :placeholder="t('org.payouts.bank.pick')" />
            <div v-else>
              <p class="text-sm font-medium">{{ t('org.payouts.bank.bank') }}</p>
              <div class="mt-1.5">
                <p v-if="banksFailed" class="flex flex-wrap items-center gap-2 text-sm text-bad" role="alert">{{ t('org.payouts.bank.banksError') }} <button type="button" class="font-medium underline underline-offset-2" @click="loadBanks">{{ t('org.payouts.setup.retry') }}</button></p>
                <span v-else class="block h-12 w-full animate-pulse rounded-card bg-line" />
              </div>
            </div>
            <UiAppField :model-value="number" :label="t('org.payouts.bank.number')" inputmode="numeric" autocomplete="off" :hint="t('org.payouts.bank.numberHint')" :error="numberError" @update:model-value="onNumber" />
          </div>

          <label v-if="needsStatement" class="mt-5 flex items-start gap-3 text-sm">
            <input v-model="established" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
            <span class="min-w-0 [overflow-wrap:anywhere]">{{ t('org.payouts.countries.statement', { country: countryName }) }}</span>
          </label>
          <label v-if="needsTerms" class="mt-4 flex items-start gap-3 text-sm">
            <input v-model="agree" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
            <i18n-t keypath="org.payouts.setup.agree" tag="span" scope="global" class="min-w-0 [overflow-wrap:anywhere]">
              <template #terms><a :href="s.terms.platform_terms_url" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.payouts.setup.termsLink') }}</a></template>
              <template #agreement><a :href="s.terms.provider_agreement_url ?? undefined" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t(agreementKey, { provider }) }}</a></template>
              <template #privacy><a :href="s.terms.provider_privacy_url ?? undefined" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.payouts.setup.privacyLink', { provider }) }}</a></template>
            </i18n-t>
          </label>
          <p v-if="!s.home" class="mt-4 text-[0.82rem] text-mute">{{ t('org.payouts.countries.currencyNote', { country: countryName }) }}</p>

          <div class="mt-6 flex gap-3">
            <UiAppButton type="button" variant="soft" block :disabled="busy" @click="dlg = false">{{ t('common.cancel') }}</UiAppButton>
            <UiAppButton type="submit" block :disabled="!ready || busy">{{ bankForm ? t('org.payouts.bank.save') : t('org.payouts.continue') }}</UiAppButton>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>
