<script setup lang="ts">
import { BadgeCheck, Check, CircleAlert, Landmark, Loader2, Lock, RefreshCw, Smartphone, X } from 'lucide-vue-next'
import type { ApiBank, ApiPayoutSession, ApiPayoutSetup, PayoutMethod, PayoutSetupStatus } from '~/utils/api'

// Payout setup in one country: where it stands at that country's payment provider, and the one next step.
// Stripe and Xendit collect identity and bank details on their own pages; Paystack has none, so its bank
// account (in Ghana, or a mobile money wallet) is typed here. As soon as the whole number is in, the bank is
// asked whose account it is and the name shows under the field (only ever the organizer's own); the number
// is never stored by Lykpass.
// Outside the organizer's own country, nothing is opened before the owner states they are established there.
// Until the identity check above is approved (`locked`), nothing new can be set up or changed here.
const props = defineProps<{ setup: ApiPayoutSetup; autoStart?: boolean; locked?: boolean }>()
const emit = defineEmits<{ opened: [country: string] }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const toast = useToast()
const payouts = usePayouts()
const s = computed(() => props.setup)

const busy = ref(false)
const identity = useVerification()
const failToast = (e: unknown) => {
  // The check was reset meanwhile (e.g. the business details changed): show where it stands now.
  if (isApiError(e) && e.code === 'IDENTITY_VERIFICATION_REQUIRED') { dlg.value = false; void identity.load().catch(() => {}) }
  toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
}
const countryName = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }).of(s.value.country) ?? s.value.country)
const provider = computed(() => ({ STRIPE: 'Stripe', XENDIT: 'Xendit', PAYSTACK: 'Paystack', STARTBUTTON: 'StartButton' })[s.value.provider ?? 'STRIPE'])

/* ---- the sheet: terms, the establishment statement, and (Paystack) the bank account ---- */
const dlg = ref(false)
const agree = ref(false)
const established = ref(false)
const needsTerms = computed(() => !s.value.terms.accepted)
const needsStatement = computed(() => s.value.establishment_confirmation_required)
const bankForm = computed(() => s.value.collects_bank_details)
// Ghana: a bank account or a mobile money wallet. Nigeria: a bank account only.
const methods = computed<PayoutMethod[]>(() => (s.value.payout_methods?.length ? s.value.payout_methods : ['BANK']))
const method = ref<PayoutMethod>('BANK')
const momo = computed(() => method.value === 'MOBILE_MONEY')
const lists = reactive<Partial<Record<PayoutMethod, ApiBank[]>>>({})
const banks = computed(() => lists[method.value] ?? null)
const banksFailed = ref(false)
const bankCode = ref('')
const number = ref('')
const loadBanks = async () => {
  const m = method.value
  if (lists[m]) return
  banksFailed.value = false
  try { lists[m] = await payouts.banks(s.value.country, m) } catch { if (m === method.value) banksFailed.value = true }
}
const bank = computed(() => banks.value?.find((b) => b.code === bankCode.value))
const pickMethod = (m: PayoutMethod) => {
  if (m === method.value) return
  method.value = m; bankCode.value = ''; number.value = ''
  void loadBanks()
}

// What a whole number looks like, so the bank is only asked once it is typed in full. A Nigerian NUBAN is
// exactly 10 digits; Ghanaian account numbers run from 9 to 16 by bank, so there we wait for a pause; a
// Ghanaian mobile number is 10 digits written the local way (024 123 4567).
const rule = computed(() => {
  if (momo.value) return { max: 10, whole: /^0[25]\d{8}$/, wait: 250, placeholder: '024 123 4567', counter: false }
  if (s.value.country === 'NG') return { max: 10, whole: /^\d{10}$/, wait: 250, placeholder: '0123456789', counter: true }
  return { max: 16, whole: /^\d{9,16}$/, wait: 900, placeholder: '1234567890123', counter: false }
})

/* ---- whose account is it: asked as soon as a bank is chosen and the whole number is typed ---- */
type Holder = { state: 'idle' | 'checking' } | { state: 'ok'; name: string } | { state: 'bad'; message: string } | { state: 'unknown'; message?: string }
const holder = ref<Holder>({ state: 'idle' })
const BAD = ['PAYOUT_BANK_ACCOUNT_INVALID', 'PAYOUT_BANK_ACCOUNT_NAME_MISMATCH', 'PAYOUT_BANK_ACCOUNT_IN_USE', 'PAYOUT_HOLDER_NAME_REQUIRED', 'PAYOUT_METHOD_UNAVAILABLE', 'VALIDATION_ERROR']
let asked = 0
let timer: ReturnType<typeof setTimeout> | undefined
watch([bankCode, number, method], ([code, digits, m]) => {
  clearTimeout(timer)
  asked++ // an answer for an earlier number is ignored
  if (!code || !rule.value.whole.test(digits)) { holder.value = { state: 'idle' }; return }
  holder.value = { state: 'checking' }
  const mine = asked
  timer = setTimeout(async () => {
    try {
      const { account_name } = await payouts.checkBankAccount(s.value.country, { method: m, bank_code: code, account_number: digits })
      if (mine === asked) holder.value = { state: 'ok', name: account_name }
    } catch (e) {
      if (mine !== asked) return
      // The bank's answer about this number shows by the field. An outage, or Paystack's lookup limit (3 a day
      // in test mode, said under the field), lets them save anyway: the API decides then.
      if (isApiError(e) && BAD.includes(e.code)) holder.value = { state: 'bad', message: e.message }
      else holder.value = { state: 'unknown', message: isApiError(e) && e.code === 'PAYOUT_PROVIDER_BUSY' ? e.message : undefined }
    }
  }, rule.value.wait)
})
onBeforeUnmount(() => clearTimeout(timer))

const ready = computed(() => (!needsTerms.value || agree.value) && (!needsStatement.value || established.value)
  && (!bankForm.value || holder.value.state === 'ok' || holder.value.state === 'unknown'))

const open = () => {
  agree.value = false; established.value = false; number.value = ''; holder.value = { state: 'idle' }
  if (bankForm.value) {
    // Changing an account starts on the kind they have; a new one on a bank account.
    const has = s.value.bank_account?.method
    method.value = has && methods.value.includes(has) ? has : methods.value[0]!
    bankCode.value = ''; void loadBanks()
  }
  // Nothing left to ask: the terms were agreed to and the provider has its own pages. Go straight there.
  if (!bankForm.value && !needsTerms.value && !needsStatement.value) return void go()
  dlg.value = true
}
const shut = () => { if (!busy.value) { dlg.value = false; number.value = '' } }

const opened = (wasNew: boolean) => { if (wasNew) emit('opened', s.value.country) }

/* ---- Stripe: its form inside Lykpass, in the page's language (its own pages follow the browser's) ---- */
const embed = ref<ApiPayoutSession | null>(null)
let embedWasNew = false
const embedded = async (): Promise<boolean> => {
  if (s.value.provider !== 'STRIPE') return false
  try {
    embed.value = await payouts.session(s.value.country, needsTerms.value ? s.value.terms.version : undefined, needsStatement.value)
    return true
  } catch (e) {
    // Not offered here (not configured), or Stripe refused the session: its own pages take over. Terms agreed
    // to on the way stay agreed to, so the link asks for nothing again.
    if (isApiError(e) && (e.code === 'PAYOUT_EMBEDDED_SETUP_UNAVAILABLE' || e.code === 'PAYOUT_PROVIDER_UNAVAILABLE')) return false
    throw e
  }
}
const embedExit = async () => {
  embed.value = null
  try {
    const now = await payouts.refresh(s.value.country)
    opened(embedWasNew)
    if (['ACTIVE', 'IN_REVIEW', 'ACTION_REQUIRED'].includes(now.status)) toast.push(t(`org.payouts.setup.back.${now.status}`), { tone: now.status === 'ACTION_REQUIRED' ? 'warn' : 'ok' })
  } catch (e) { failToast(e) }
}
/** The form couldn't load: Stripe's own pages instead (the terms were agreed to when the form was asked for). */
const embedFallback = async () => {
  embed.value = null
  busy.value = true
  try {
    const { url } = await payouts.link(s.value.country)
    if (url) return window.location.assign(url)
    busy.value = false
  } catch (e) { busy.value = false; failToast(e) }
}

/** Stripe (its form here, else its pages) / Xendit: the provider's own pages, or an emailed invitation. */
const go = async () => {
  if (busy.value) return
  busy.value = true
  const wasNew = s.value.status === 'NOT_STARTED'
  try {
    if (await embedded()) {
      embedWasNew = wasNew
      dlg.value = false
      busy.value = false
      return
    }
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
      method: method.value, bank_code: bankCode.value, account_number: number.value,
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
onMounted(() => { if (props.autoStart && !props.locked) open() })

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
    if (s.value.status === 'NOT_STARTED') text = t(methods.value.length > 1 ? 'org.payouts.bank.missingAny' : 'org.payouts.bank.missing')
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
const many = computed(() => methods.value.length > 1)
const actionLabel = (a: Action) => {
  if (a === 'addAccount') return t(!bankForm.value ? 'org.payouts.addAccount' : many.value ? 'org.payouts.bank.addAny' : 'org.payouts.bank.add')
  if (a === 'changeBank') return t(many.value ? 'org.payouts.bank.changeAny' : 'org.payouts.bank.change')
  return t(`org.payouts.setup.a.${a}`)
}
const title = computed(() => (bankForm.value ? t(many.value ? 'org.payouts.bank.titleAny' : 'org.payouts.bank.title', { country: countryName.value }) : needsStatement.value ? t('org.payouts.countries.dlgTitle', { country: countryName.value }) : t('org.payouts.dlgTitle')))
// The words in the form follow what is being paid into: a bank account, or a mobile money wallet.
const m = (key: string) => t(`org.payouts.${momo.value ? 'momo' : 'bank'}.${key}`)
const hint = computed(() => (momo.value ? t('org.payouts.momo.numberHint') : s.value.country === 'NG' ? t('org.payouts.bank.numberHint') : t('org.payouts.bank.numberHintAny')))
/** A mobile number shows the way it is said: 024 123 4567. */
const shown = computed(() => (momo.value ? number.value.replace(/^(\d{3})(\d{0,3})(\d{0,4}).*$/, (_, a, b, c) => [a, b, c].filter(Boolean).join(' ')) : number.value))
const onNumber = (e: Event) => {
  const el = e.target as HTMLInputElement
  let digits = el.value.replace(/\D/g, '')
  // "+233 24…" or "24…" is the same wallet as "024…".
  if (momo.value && digits) digits = digits.startsWith('233') ? `0${digits.slice(3)}` : digits.startsWith('0') ? digits : `0${digits}`
  number.value = digits.slice(0, rule.value.max)
  el.value = shown.value // a pasted "0123 456 789" or letters never show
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
          <OrgBankLogo :name="s.bank_account.bank_name" :country="s.country" size="md" />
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
      <UiAppButton v-else-if="locked" variant="soft" class="w-full sm:w-auto" disabled :title="t('org.verify.lockedHint')"><Lock class="h-4 w-4" aria-hidden /> {{ actionLabel(view.action) }}</UiAppButton>
      <UiAppButton v-else :variant="['update', 'changeBank'].includes(view.action) ? 'outline' : 'brand'" class="w-full sm:w-auto" :disabled="busy" @click="open">{{ actionLabel(view.action) }}</UiAppButton>
    </div>

    <OrgStripeOnboarding v-if="embed" :country="s.country" :start="embed" @exit="embedExit" @fallback="embedFallback" />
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
              <p class="flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ bankForm ? m('dlgText') : t('org.payouts.dlgText') }}</p>

              <div v-if="bankForm" class="mt-5 space-y-4">
                <!-- Ghana: paid into a bank account, or to a mobile money wallet -->
                <fieldset v-if="many">
                  <legend class="text-sm font-medium">{{ t('org.payouts.momo.how') }}</legend>
                  <div class="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup">
                    <button v-for="opt in methods" :key="opt" type="button" role="radio" :aria-checked="method === opt"
                      class="flex min-h-[4.25rem] min-w-0 items-center gap-2.5 rounded-ctl border px-3 py-2.5 text-left transition-colors"
                      :class="method === opt ? 'border-brand bg-brand/5 ring-1 ring-inset ring-brand' : 'border-line hover:border-mute/40'" @click="pickMethod(opt)">
                      <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full" :class="method === opt ? 'bg-brand text-on-brand' : 'bg-tint text-mute'">
                        <Smartphone v-if="opt === 'MOBILE_MONEY'" class="h-[1.125rem] w-[1.125rem]" aria-hidden /><Landmark v-else class="h-[1.125rem] w-[1.125rem]" aria-hidden />
                      </span>
                      <span class="min-w-0">
                        <span class="block text-sm font-semibold leading-tight [overflow-wrap:anywhere]">{{ t(`org.payouts.momo.method.${opt}`) }}</span>
                        <span class="mt-0.5 block text-xs leading-tight text-mute [overflow-wrap:anywhere]">{{ t(`org.payouts.momo.methodSub.${opt}`) }}</span>
                      </span>
                    </button>
                  </div>
                </fieldset>

                <!-- A handful of mobile networks are tiles; banks are a searchable list -->
                <fieldset v-if="momo && banks && banks.length <= 4">
                  <legend class="text-sm font-medium">{{ m('bank') }}</legend>
                  <div class="mt-1.5 grid gap-2" :class="banks.length > 2 ? 'grid-cols-3' : 'grid-cols-2'" role="radiogroup">
                    <button v-for="b in banks" :key="b.code" type="button" role="radio" :aria-checked="bankCode === b.code"
                      class="relative flex min-w-0 flex-col items-center gap-1.5 rounded-ctl border px-1.5 pb-2 pt-3 text-center transition-colors"
                      :class="bankCode === b.code ? 'border-brand bg-brand/5 ring-1 ring-inset ring-brand' : 'border-line hover:border-mute/40'" @click="bankCode = b.code">
                      <OrgBankLogo :name="b.name" :code="b.code" :country="s.country" size="lg" />
                      <span class="w-full text-xs font-medium leading-tight [overflow-wrap:anywhere]">{{ b.name }}</span>
                      <Check v-if="bankCode === b.code" class="absolute right-1.5 top-1.5 h-4 w-4 text-brand-ink" :stroke-width="2.5" aria-hidden />
                    </button>
                  </div>
                </fieldset>
                <OrgBankSelect v-else-if="banks" :key="method" v-model="bankCode" :banks="banks" :country="s.country" :label="m('bank')" :placeholder="m('pick')" />
                <div v-else>
                  <p class="text-sm font-medium">{{ m('bank') }}</p>
                  <div class="mt-1.5">
                    <p v-if="banksFailed" class="flex flex-wrap items-center gap-2 text-sm text-bad" role="alert">{{ m('banksError') }} <button type="button" class="font-medium underline underline-offset-2" @click="loadBanks">{{ t('org.payouts.setup.retry') }}</button></p>
                    <span v-else class="block h-[3.25rem] w-full animate-pulse rounded-ctl bg-line" />
                  </div>
                </div>

                <div>
                  <div class="flex items-baseline justify-between gap-3">
                    <label :for="numberId" class="text-sm font-medium">{{ m('number') }}</label>
                    <span v-if="rule.counter" class="text-xs tabular-nums text-mute" aria-hidden="true">{{ number.length }}/{{ rule.max }}</span>
                  </div>
                  <input :id="numberId" :key="method" :value="shown" type="text" :inputmode="momo ? 'tel' : 'numeric'" :autocomplete="momo ? 'tel-national' : 'off'" enterkeyhint="done" :spellcheck="false" :placeholder="rule.placeholder"
                    :aria-invalid="holder.state === 'bad' ? 'true' : undefined" :aria-describedby="`${numberId}-s`"
                    class="mt-1.5 w-full rounded-ctl border bg-surface px-3.5 py-3 font-mono text-lg tabular-nums tracking-[0.18em] placeholder:tracking-[0.18em] placeholder:text-mute/40 field-draw focus:outline-none"
                    :class="holder.state === 'bad' ? 'border-bad' : holder.state === 'ok' ? 'border-ok' : 'border-line hover:border-mute/40'" @input="onNumber">

                  <!-- Whose account it is, straight from the bank -->
                  <div :id="`${numberId}-s`" class="mt-2 min-h-[1.25rem]" aria-live="polite">
                    <Transition name="fade" mode="out-in">
                      <p v-if="holder.state === 'checking'" key="c" class="flex items-center gap-2 text-sm text-mute"><Loader2 class="h-4 w-4 animate-spin" aria-hidden /> {{ m('checking') }}</p>
                      <div v-else-if="holder.state === 'ok'" key="o" class="flex items-center gap-3 rounded-ctl bg-ok-tint px-3 py-2.5">
                        <OrgBankLogo v-if="bank" :name="bank.name" :code="bank.code" :country="s.country" size="md" />
                        <div class="min-w-0 flex-1">
                          <p class="text-xs font-medium text-ok">{{ t('org.payouts.bank.accountName') }}</p>
                          <p class="font-semibold uppercase leading-snug tracking-wide text-ink [overflow-wrap:anywhere]">{{ holder.name }}</p>
                        </div>
                        <BadgeCheck class="h-6 w-6 shrink-0 text-ok" aria-hidden />
                      </div>
                      <p v-else-if="holder.state === 'bad'" key="b" class="flex items-start gap-2 text-sm text-bad" role="alert"><CircleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ holder.message }}</p>
                      <p v-else-if="holder.state === 'unknown'" key="u" class="flex items-start gap-2 text-sm" :class="holder.message ? 'text-warn' : 'text-mute'"><CircleAlert v-if="holder.message" class="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{{ holder.message ?? m('checkLater') }}</p>
                      <p v-else key="i" class="text-[0.82rem] text-mute">{{ hint }}</p>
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
              <UiAppButton type="submit" block :disabled="!ready || busy"><Loader2 v-if="busy" class="h-4 w-4 animate-spin" aria-hidden /> {{ bankForm ? m('save') : t('org.payouts.continue') }}</UiAppButton>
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
