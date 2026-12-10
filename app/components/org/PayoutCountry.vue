<script setup lang="ts">
import { BadgeCheck, CircleAlert, Loader2, Lock, RefreshCw, X } from 'lucide-vue-next'
import type { ApiBank, ApiPayoutSetup, PayoutSetupStatus } from '~/utils/api'

// Payout setup in one country: where it stands at that country's payment provider, and the one next step.
// Stripe and Xendit collect identity and bank details on their own pages; Paystack has none, so its bank
// account is typed here. As soon as the 10 digits are in, the bank is asked whose account it is and the name
// shows under the field (only ever the organizer's own); the number is never stored by Lykpass.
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

/* ---- the sheet: terms, the establishment statement, and (Paystack) the bank account ---- */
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
const loadBanks = async () => {
  if (banks.value) return
  banksFailed.value = false
  try { banks.value = await payouts.banks(s.value.country) } catch { banksFailed.value = true }
}
const bank = computed(() => banks.value?.find((b) => b.code === bankCode.value))

/* ---- whose account is it: asked as soon as a bank is chosen and the 10 digits are typed ---- */
type Holder = { state: 'idle' | 'checking' } | { state: 'ok'; name: string } | { state: 'bad'; message: string } | { state: 'unknown' }
const holder = ref<Holder>({ state: 'idle' })
const BAD = ['PAYOUT_BANK_ACCOUNT_INVALID', 'PAYOUT_BANK_ACCOUNT_NAME_MISMATCH', 'PAYOUT_BANK_ACCOUNT_IN_USE', 'PAYOUT_HOLDER_NAME_REQUIRED', 'VALIDATION_ERROR']
let asked = 0
let timer: ReturnType<typeof setTimeout> | undefined
watch([bankCode, number], ([code, digits]) => {
  clearTimeout(timer)
  asked++ // an answer for an earlier number is ignored
  if (!code || !/^\d{10}$/.test(digits)) { holder.value = { state: 'idle' }; return }
  holder.value = { state: 'checking' }
  const mine = asked
  timer = setTimeout(async () => {
    try {
      const { account_name } = await payouts.checkBankAccount(s.value.country, { bank_code: code, account_number: digits })
      if (mine === asked) holder.value = { state: 'ok', name: account_name }
    } catch (e) {
      if (mine !== asked) return
      // The bank's answer about this number shows by the field; an outage or a busy limit lets them save anyway
      // (the bank is asked again then).
      holder.value = isApiError(e) && BAD.includes(e.code) ? { state: 'bad', message: e.message } : { state: 'unknown' }
    }
  }, 250)
})
onBeforeUnmount(() => clearTimeout(timer))

const ready = computed(() => (!needsTerms.value || agree.value) && (!needsStatement.value || established.value)
  && (!bankForm.value || holder.value.state === 'ok' || holder.value.state === 'unknown'))

const open = () => {
  agree.value = false; established.value = false; number.value = ''; holder.value = { state: 'idle' }
  if (bankForm.value) { bankCode.value = ''; void loadBanks() }
  // Nothing left to ask: the terms were agreed to and the provider has its own pages. Go straight there.
  if (!bankForm.value && !needsTerms.value && !needsStatement.value) return void go()
  dlg.value = true
}
const shut = () => { if (!busy.value) { dlg.value = false; number.value = '' } }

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
    if (isApiError(e) && BAD.includes(e.code)) holder.value = { state: 'bad', message: e.message }
    else failToast(e)
  } finally { busy.value = false }
}
const submit = () => (bankForm.value ? saveBank() : go())
// Escape closes an open bank list first (it listens on the document, after this sheet), then the sheet.
const listOpen = () => !!document.querySelector('[role=combobox][aria-expanded=true]')
const check = async () => { busy.value = true; try { await payouts.refresh(s.value.country) } catch (e) { failToast(e) } finally { busy.value = false } }

// Landed back with an expired provider link: fetch a new one straight away.
onMounted(() => { if (props.autoStart) open() })

/* ---- what to show ---- */
// Every status has its own colour, the same on the dot, the badge and the button: green is paid, blue is
// waiting on the provider (nothing to do), amber needs the organizer, red was refused, grey isn't open.
type Tone = 'ok' | 'info' | 'warn' | 'bad' | 'mute'
type Action = 'addAccount' | 'continue' | 'update' | 'check' | 'support' | 'changeBank'
const views: Record<PayoutSetupStatus, { tone: Tone; text: string; action?: Action; badge?: string }> = {
  NOT_STARTED: { tone: 'warn', text: 'org.payouts.accountMissing', action: 'addAccount', badge: 'org.payouts.setup.notSetUp' },
  ACTION_REQUIRED: { tone: 'warn', text: 'org.payouts.setup.s.ACTION_REQUIRED', action: 'continue', badge: 'org.payouts.setup.actionNeeded' },
  IN_REVIEW: { tone: 'info', text: 'org.payouts.setup.s.IN_REVIEW', action: 'check', badge: 'org.payouts.setup.inReview' },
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
const tones: Record<Tone, string> = {
  ok: 'bg-ok-tint text-ok ring-ok/25', info: 'bg-info-tint text-info ring-info/25', warn: 'bg-warn-tint text-warn ring-warn/25',
  bad: 'bg-bad-tint text-bad ring-bad/25', mute: 'bg-tint text-mute ring-line',
}
const dots: Record<Tone, string> = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', bad: 'bg-bad', mute: 'bg-mute' }
const actionLabel = (a: Action) => (a === 'addAccount' ? t(bankForm.value ? 'org.payouts.bank.add' : 'org.payouts.addAccount') : a === 'changeBank' ? t('org.payouts.bank.change') : t(`org.payouts.setup.a.${a}`))
const title = computed(() => (bankForm.value ? t('org.payouts.bank.title', { country: countryName.value }) : needsStatement.value ? t('org.payouts.countries.dlgTitle', { country: countryName.value }) : t('org.payouts.dlgTitle')))
const onNumber = (e: Event) => {
  const el = e.target as HTMLInputElement
  number.value = el.value.replace(/\D/g, '').slice(0, 10)
  el.value = number.value // a pasted "0123 456 789" or letters never show
}
const numberId = useId()
</script>

<template>
  <div class="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
    <div class="flex min-w-0 flex-1 items-start gap-3">
      <span class="relative mt-0.5 shrink-0">
        <UiFlag :country="s.country" class="!h-7 !w-10 !rounded-[0.4rem]" />
        <span class="absolute -bottom-1 -right-1 h-3 w-3 rounded-full ring-2 ring-surface" :class="dots[view.tone]" aria-hidden="true" />
      </span>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h4 class="font-semibold leading-tight [overflow-wrap:anywhere]">{{ countryName }}</h4>
          <span v-if="s.home" class="rounded-tag bg-line px-2 py-0.5 text-xs font-semibold text-mute">{{ t('org.payouts.countries.home') }}</span>
          <OrgProviderBadge v-if="s.provider" :provider="s.provider" />
          <span v-if="'badge' in view && view.badge" class="inline-flex items-center gap-1.5 rounded-tag px-2 py-0.5 text-xs font-semibold ring-1 ring-inset" :class="tones[view.tone]"><span class="h-1.5 w-1.5 rounded-full" :class="[dots[view.tone], view.tone === 'info' ? 'animate-pulse motion-reduce:animate-none' : '']" aria-hidden="true" />{{ view.badge }}</span>
        </div>
        <!-- Paystack: the bank account being paid, as a small card -->
        <div v-if="bankForm && s.bank_account" class="mt-2 flex max-w-sm items-center gap-3 rounded-ctl bg-tint px-3 py-2">
          <OrgBankLogo :name="s.bank_account.bank_name" size="md" />
          <div class="min-w-0">
            <p class="truncate text-sm font-medium">{{ s.bank_account.bank_name }}</p>
            <p class="text-xs tabular-nums tracking-wider text-mute" aria-hidden="true">•••• {{ s.bank_account.last4 }}</p>
          </div>
          <span class="sr-only">{{ view.text }}</span>
        </div>
        <p v-else class="mt-1 text-sm text-mute [overflow-wrap:anywhere]">{{ view.text }}</p>
        <p v-if="deadline" class="mt-1 text-sm font-medium text-warn">{{ t('org.payouts.setup.deadline', { date: deadline }) }}</p>
      </div>
    </div>

    <div v-if="'action' in view && view.action" class="pl-[3.25rem] sm:shrink-0 sm:pl-0">
      <UiAppButton v-if="view.action === 'support'" variant="outline" class="w-full sm:w-auto" :to="localePath('/support')">{{ actionLabel(view.action) }}</UiAppButton>
      <UiAppButton v-else-if="view.action === 'check'" variant="outline" class="w-full sm:w-auto" :disabled="busy" @click="check"><RefreshCw class="h-4 w-4" :class="busy ? 'animate-spin' : ''" aria-hidden /> {{ actionLabel(view.action) }}</UiAppButton>
      <UiAppButton v-else :variant="['update', 'changeBank'].includes(view.action) ? 'outline' : 'brand'" class="w-full sm:w-auto" :disabled="busy" @click="open">{{ actionLabel(view.action) }}</UiAppButton>
    </div>

    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="dlg" class="fixed inset-0 z-[85] flex items-end justify-center bg-night/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" :aria-labelledby="`pa-h-${s.country}`" @click.self="shut" @keydown.esc="!listOpen() && shut()">
          <form class="sheet-panel flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-panel bg-surface shadow-lift sm:max-h-[88dvh] sm:rounded-panel" @submit.prevent="submit">
            <div class="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" aria-hidden="true" />
            <header class="flex shrink-0 items-start gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-6">
              <UiFlag :country="s.country" class="mt-1 !h-6 !w-8 !rounded-[0.35rem]" />
              <h2 :id="`pa-h-${s.country}`" class="min-w-0 flex-1 font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ title }}</h2>
              <button type="button" class="-mr-1.5 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" :aria-label="t('common.close')" :disabled="busy" @click="shut"><X class="h-5 w-5" aria-hidden /></button>
            </header>

            <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">
              <p class="flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ bankForm ? t('org.payouts.bank.dlgText') : t('org.payouts.dlgText') }}</p>

              <div v-if="bankForm" class="mt-5 space-y-4">
                <OrgBankSelect v-if="banks" v-model="bankCode" :banks="banks" :label="t('org.payouts.bank.bank')" :placeholder="t('org.payouts.bank.pick')" />
                <div v-else>
                  <p class="text-sm font-medium">{{ t('org.payouts.bank.bank') }}</p>
                  <div class="mt-1.5">
                    <p v-if="banksFailed" class="flex flex-wrap items-center gap-2 text-sm text-bad" role="alert">{{ t('org.payouts.bank.banksError') }} <button type="button" class="font-medium underline underline-offset-2" @click="loadBanks">{{ t('org.payouts.setup.retry') }}</button></p>
                    <span v-else class="block h-[3.25rem] w-full animate-pulse rounded-ctl bg-line" />
                  </div>
                </div>

                <div>
                  <div class="flex items-baseline justify-between gap-3">
                    <label :for="numberId" class="text-sm font-medium">{{ t('org.payouts.bank.number') }}</label>
                    <span class="text-xs tabular-nums text-mute" aria-hidden="true">{{ number.length }}/10</span>
                  </div>
                  <input :id="numberId" :value="number" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done" :spellcheck="false" :placeholder="'0123456789'"
                    :aria-invalid="holder.state === 'bad' ? 'true' : undefined" :aria-describedby="`${numberId}-s`"
                    class="mt-1.5 w-full rounded-ctl border bg-surface px-3.5 py-3 font-mono text-lg tabular-nums tracking-[0.18em] placeholder:tracking-[0.18em] placeholder:text-mute/40 field-draw focus:outline-none"
                    :class="holder.state === 'bad' ? 'border-bad' : holder.state === 'ok' ? 'border-ok' : 'border-line hover:border-mute/40'" @input="onNumber">

                  <!-- Whose account it is, straight from the bank -->
                  <div :id="`${numberId}-s`" class="mt-2 min-h-[1.25rem]" aria-live="polite">
                    <Transition name="fade" mode="out-in">
                      <p v-if="holder.state === 'checking'" key="c" class="flex items-center gap-2 text-sm text-mute"><Loader2 class="h-4 w-4 animate-spin" aria-hidden /> {{ t('org.payouts.bank.checking') }}</p>
                      <div v-else-if="holder.state === 'ok'" key="o" class="flex items-center gap-3 rounded-ctl bg-ok-tint px-3 py-2.5">
                        <OrgBankLogo v-if="bank" :name="bank.name" :code="bank.code" size="md" />
                        <div class="min-w-0 flex-1">
                          <p class="text-xs font-medium text-ok">{{ t('org.payouts.bank.accountName') }}</p>
                          <p class="font-semibold uppercase leading-snug tracking-wide text-ink [overflow-wrap:anywhere]">{{ holder.name }}</p>
                        </div>
                        <BadgeCheck class="h-6 w-6 shrink-0 text-ok" aria-hidden />
                      </div>
                      <p v-else-if="holder.state === 'bad'" key="b" class="flex items-start gap-2 text-sm text-bad" role="alert"><CircleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ holder.message }}</p>
                      <p v-else-if="holder.state === 'unknown'" key="u" class="text-sm text-mute">{{ t('org.payouts.bank.checkLater') }}</p>
                      <p v-else key="i" class="text-[0.82rem] text-mute">{{ t('org.payouts.bank.numberHint') }}</p>
                    </Transition>
                  </div>
                </div>
              </div>

              <label v-if="needsStatement" class="mt-5 flex items-start gap-3 rounded-ctl p-1 text-sm">
                <input v-model="established" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
                <span class="min-w-0 [overflow-wrap:anywhere]">{{ t('org.payouts.countries.statement', { country: countryName }) }}</span>
              </label>
              <label v-if="needsTerms" class="mt-4 flex items-start gap-3 rounded-ctl p-1 text-sm">
                <input v-model="agree" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
                <i18n-t keypath="org.payouts.setup.agree" tag="span" scope="global" class="min-w-0 [overflow-wrap:anywhere]">
                  <template #terms><a :href="s.terms.platform_terms_url" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.payouts.setup.termsLink') }}</a></template>
                  <template #agreement><a :href="s.terms.provider_agreement_url ?? undefined" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t(agreementKey, { provider }) }}</a></template>
                  <template #privacy><a :href="s.terms.provider_privacy_url ?? undefined" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.payouts.setup.privacyLink', { provider }) }}</a></template>
                </i18n-t>
              </label>
              <p v-if="!s.home" class="mt-4 text-[0.82rem] text-mute">{{ t('org.payouts.countries.currencyNote', { country: countryName }) }}</p>
            </div>

            <footer class="flex shrink-0 flex-col-reverse gap-2 border-t border-sep px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:gap-3 sm:px-6 sm:pb-6 sm:pt-4">
              <UiAppButton type="button" variant="soft" block :disabled="busy" @click="shut">{{ t('common.cancel') }}</UiAppButton>
              <UiAppButton type="submit" block :disabled="!ready || busy"><Loader2 v-if="busy" class="h-4 w-4 animate-spin" aria-hidden /> {{ bankForm ? t('org.payouts.bank.save') : t('org.payouts.continue') }}</UiAppButton>
            </footer>
          </form>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.sheet-enter-active, .sheet-leave-active { transition: opacity .2s ease; }
.sheet-enter-active .sheet-panel, .sheet-leave-active .sheet-panel { transition: transform .34s cubic-bezier(.32, .72, 0, 1); }
.sheet-enter-from, .sheet-leave-to { opacity: 0; }
.sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: translateY(100%); }
@media (min-width: 640px) { .sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: translateY(12px) scale(.98); } }
@media (prefers-reduced-motion: reduce) { .sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: none; } }
.fade-enter-active, .fade-leave-active { transition: opacity .15s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
