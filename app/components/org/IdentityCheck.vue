<script setup lang="ts">
import { BadgeCheck, BellRing, Building2, Camera, CircleAlert, Clock, FileText, IdCard, Loader2, Lock, RefreshCw, ScanFace, ShieldCheck, Smartphone, UsersRound, X } from 'lucide-vue-next'
import type { ApiVerification, VerificationState } from '~/utils/api'

// Step 1 of payouts: proving who gets paid. Didit runs the check on its own pages, so Lykpass never sees an ID
// or a selfie. An individual organizer's owner shows an ID, takes a selfie and confirms their phone (KYC); a
// registered business is checked against its registry, and its directors or owners may each get a short check
// of their own (KYB). Until it is approved, the payout accounts below stay locked. An individual organizer is
// paid in its owner's name, so a co-owner can only wait, and nudge the owner.
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { can, workspace } = useOrgRole()
const identity = useVerification()
const { check } = identity
const auth = useAuth()
// An approval may fill in the registry's name and number and the proven phone: show them in Settings too.
const approved = (s: ApiVerification) => { if (s.verified) void auth.loadOrganizer().catch(() => {}) }
const allowed = computed(() => can('payouts.manage'))
const failed = ref(false)
const busy = ref(false)
const failToast = (e: unknown) => toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })

/* ---- loading, and landing back from Didit (?verification=return) ---- */
const landed = async () => {
  failed.value = false
  const back = route.query.verification === 'return'
  try { await identity.load() } catch { failed.value = true; return }
  if (!back) return
  await router.replace({ query: { ...route.query, verification: undefined, verificationSessionId: undefined, status: undefined } })
  try {
    const now = await identity.refresh()
    approved(now)
    const tone = now.status === 'APPROVED' ? 'ok' : now.status === 'DECLINED' ? 'bad' : now.status === 'IN_REVIEW' ? 'ok' : 'warn'
    toast.push(t(`org.verify.back.${now.status}`), { tone })
  } catch { /* the card already shows the last known state */ }
}
watch([() => workspace.value?.organizer_id, allowed], () => { identity.clear(); if (allowed.value) void landed() }, { immediate: true })

const v = computed(() => check.value)
const business = computed(() => v.value?.kind === 'BUSINESS')
const k = (key: string) => t(`org.verify.${business.value ? 'business' : 'person'}.${key}`)
const waiting = computed(() => v.value?.waiting_for === 'ACCOUNT_OWNER')

/* ---- what to show ---- */
type Tone = 'ok' | 'info' | 'warn' | 'bad' | 'mute'
const looks: Record<VerificationState, { tone: Tone; badge: string }> = {
  NOT_STARTED: { tone: 'warn', badge: 'org.verify.badge.required' },
  PENDING: { tone: 'warn', badge: 'org.verify.badge.unfinished' },
  IN_REVIEW: { tone: 'info', badge: 'org.verify.badge.inReview' },
  APPROVED: { tone: 'ok', badge: 'org.verify.badge.verified' },
  DECLINED: { tone: 'bad', badge: 'org.verify.badge.declined' },
  EXPIRED: { tone: 'warn', badge: 'org.verify.badge.expired' },
}
const tones: Record<Tone, string> = { ok: 'bg-ok-tint text-ok ring-ok/25', info: 'bg-info-tint text-info ring-info/25', warn: 'bg-warn-tint text-warn ring-warn/25', bad: 'bg-bad-tint text-bad ring-bad/25', mute: 'bg-tint text-mute ring-line' }
const dots: Record<Tone, string> = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', bad: 'bg-bad', mute: 'bg-mute' }
const look = computed(() => (v.value ? looks[v.value.status] : looks.NOT_STARTED))
const text = computed(() => {
  const s = v.value
  if (!s) return ''
  if (!s.available) return t('org.verify.unavailable')
  if (waiting.value && !s.verified) return t('org.verify.waiting', { name: s.account_owner_name ?? '' })
  if (s.status === 'DECLINED') return s.decline_reason === 'underage' ? t('org.verify.declined.underage') : k('declined')
  return k(`s.${s.status}`)
})
const restartNote = computed(() => (v.value?.restart_reason ? t(`org.verify.restart.${v.value.restart_reason}`, { kind: k('noun') }) : ''))
const verifiedOn = computed(() => (v.value?.verified_at ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(v.value.verified_at)) : ''))
/** "+234 801 234 5678" reads better than "+2348012345678". */
const phone = computed(() => v.value?.phone?.replace(/^(\+\d{1,3})(\d{3})(\d{3})(\d+)$/, '$1 $2 $3 $4') ?? '')

const action = computed<'start' | 'continue' | 'retry' | 'check' | 'remind' | null>(() => {
  const s = v.value
  if (!s || !s.available || s.verified) return null
  if (waiting.value) return 'remind'
  if (s.status === 'IN_REVIEW') return 'check'
  if (s.status === 'PENDING') return 'continue'
  if (s.status === 'DECLINED' || s.status === 'EXPIRED') return 'retry'
  return s.can_start ? 'start' : null
})
const actionLabel = computed(() => (action.value === 'remind' ? t('org.verify.a.remind', { name: v.value?.account_owner_name ?? '' }) : action.value === 'start' || action.value === 'retry' ? k(`a.${action.value}`) : t(`org.verify.a.${action.value}`)))

/* ---- the steps it takes, shown before they start ---- */
const steps = computed(() => (business.value
  ? [{ icon: Building2, key: 'registry' }, { icon: FileText, key: 'docs' }, { icon: UsersRound, key: 'people' }]
  : [{ icon: IdCard, key: 'document' }, { icon: ScanFace, key: 'selfie' }, { icon: Smartphone, key: 'phone' }]))

/* ---- doing it ---- */
const dlg = ref(false)
const agree = ref(false)
const go = async (consent?: string) => {
  if (busy.value) return
  busy.value = true
  try {
    const { url } = await identity.start(consent)
    return window.location.assign(url) // `busy` stays on until the page is gone
  } catch (e) {
    busy.value = false
    if (isApiError(e) && ['VERIFICATION_ALREADY_APPROVED', 'VERIFICATION_IN_REVIEW'].includes(e.code)) void identity.refresh().catch(() => {})
    failToast(e)
  }
}
const onAction = async () => {
  if (action.value === 'continue') return go()
  if (action.value === 'start' || action.value === 'retry') { agree.value = false; dlg.value = true; return }
  busy.value = true
  try {
    if (action.value === 'check') {
      const now = await identity.refresh()
      approved(now)
      if (now.status !== 'IN_REVIEW') toast.push(t(`org.verify.back.${now.status}`), { tone: now.status === 'APPROVED' ? 'ok' : 'warn' })
    } else if (action.value === 'remind') toast.push(await identity.remind(), { tone: 'ok' })
  } catch (e) { failToast(e) } finally { busy.value = false }
}
const shut = () => { if (!busy.value) dlg.value = false }
const titleId = useId()
const actionIcon = computed(() => (action.value === 'remind' ? BellRing : action.value === 'check' ? RefreshCw : null))
const mark = (s: ApiVerification | null) => (s?.verified ? BadgeCheck : s?.status === 'DECLINED' ? CircleAlert : s?.status === 'IN_REVIEW' ? Clock : ShieldCheck)
</script>

<template>
  <section v-if="allowed" class="overflow-hidden rounded-card bg-surface ring-1 ring-sep" :aria-labelledby="titleId" :aria-busy="!v && !failed">
    <div v-if="failed" class="flex flex-wrap items-center justify-between gap-3 p-5">
      <p class="text-sm text-mute" role="alert">{{ t('org.verify.loadError') }}</p>
      <UiAppButton variant="soft" @click="landed"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
    </div>
    <div v-else-if="!v" class="space-y-2 p-5"><span class="block h-4 w-48 max-w-full animate-pulse rounded bg-line" /><span class="block h-4 w-72 max-w-full animate-pulse rounded bg-line" /></div>

    <template v-else>
      <div class="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
        <!-- On a phone the mark sits beside the title (as on "Your countries"), not alone on a row above it -->
        <div class="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
        <span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl ring-1 ring-inset sm:h-11 sm:w-11" :class="tones[look.tone]"><component :is="mark(v)" class="h-5 w-5" aria-hidden /></span>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold uppercase tracking-wide text-mute">{{ v.verified ? t('org.verify.stepDone') : t('org.verify.step') }}</p>
          <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 :id="titleId" class="font-semibold leading-tight [overflow-wrap:anywhere]">{{ v.verified ? k('doneTitle') : k('title') }}</h3>
            <span class="inline-flex items-center gap-1.5 rounded-tag px-2 py-0.5 text-xs font-semibold ring-1 ring-inset" :class="tones[look.tone]"><span class="h-1.5 w-1.5 rounded-full" :class="[dots[look.tone], look.tone === 'info' ? 'animate-pulse motion-reduce:animate-none' : '']" aria-hidden="true" />{{ t(look.badge) }}</span>
          </div>

          <!-- Approved: who was verified, and the phone it proved -->
          <dl v-if="v.verified" class="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            <dt class="text-mute">{{ k('nameLabel') }}</dt><dd class="font-medium [overflow-wrap:anywhere]">{{ v.verified_name }}</dd>
            <template v-if="phone"><dt class="text-mute">{{ t('org.verify.phoneLabel') }}</dt><dd class="font-medium tabular-nums">{{ phone }} <span class="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-ok"><BadgeCheck class="h-3.5 w-3.5" aria-hidden /> {{ t('org.verify.phoneVerified') }}</span></dd></template>
            <template v-if="verifiedOn"><dt class="text-mute">{{ t('org.verify.onLabel') }}</dt><dd>{{ verifiedOn }}</dd></template>
          </dl>
          <template v-else>
            <p class="mt-1 text-sm text-ink-2 [overflow-wrap:anywhere]">{{ text }}</p>
            <p v-if="restartNote" class="mt-2 rounded-ctl bg-warn-tint px-3 py-2 text-sm text-warn" role="status">{{ restartNote }}</p>
            <ul v-if="v.status === 'DECLINED' && v.decline_reason !== 'underage' && !waiting" class="mt-2 space-y-1 text-sm text-mute">
              <li v-for="n in 3" :key="n" class="flex gap-2"><span class="mt-2 h-1 w-1 shrink-0 rounded-full bg-mute" aria-hidden="true" />{{ k(`tips.${n}`) }}</li>
            </ul>
          </template>
        </div>
        </div>
        <div v-if="action" class="sm:shrink-0">
          <UiAppButton :variant="action === 'check' || action === 'remind' ? 'outline' : 'brand'" class="w-full sm:w-auto" :disabled="busy" @click="onAction">
            <Loader2 v-if="busy" class="h-4 w-4 animate-spin" aria-hidden /><component :is="actionIcon" v-else-if="actionIcon" class="h-4 w-4" aria-hidden /> {{ actionLabel }}
          </UiAppButton>
        </div>
      </div>

      <!-- What it takes, before they start -->
      <ol v-if="!v.verified && !waiting && v.available && (v.status === 'NOT_STARTED' || v.status === 'EXPIRED')" class="space-y-3.5 border-t border-sep p-4 sm:grid sm:grid-cols-3 sm:gap-px sm:space-y-0 sm:bg-sep sm:p-0">
        <li v-for="(s, i) in steps" :key="s.key" class="flex items-start gap-3 bg-surface sm:flex-col sm:gap-2 sm:p-5">
          <span class="relative grid h-9 w-9 shrink-0 place-items-center rounded-ctl bg-tint text-ink-2"><component :is="s.icon" class="h-[1.125rem] w-[1.125rem]" aria-hidden /><span class="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-[0.65rem] font-bold text-surface" aria-hidden="true">{{ i + 1 }}</span></span>
          <p class="min-w-0 text-sm text-mute"><span class="block font-semibold text-ink">{{ k(`steps.${s.key}.title`) }}</span>{{ k(`steps.${s.key}.text`) }}</p>
        </li>
      </ol>

      <!-- Who runs it -->
      <footer class="flex flex-col gap-2 border-t border-sep bg-grp/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p class="flex items-start gap-2 text-[0.82rem] text-mute"><Lock class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {{ k('privacy') }}</p>
        <a href="https://didit.me" target="_blank" rel="noopener" class="inline-flex shrink-0 items-center gap-2 self-start rounded-ctl py-1 text-xs font-medium text-mute hover:text-ink sm:self-auto" :aria-label="t('org.verify.securedBy', { provider: 'Didit' })">
          <span aria-hidden="true">{{ t('org.verify.securedByShort') }}</span>
          <img src="/brand/didit/didit-logo-black.svg" alt="" width="52" height="19" class="h-[1.1rem] w-auto [[data-theme=dark]_&]:hidden">
          <img src="/brand/didit/didit-logo-white.svg" alt="" width="52" height="19" class="hidden h-[1.1rem] w-auto [[data-theme=dark]_&]:block">
        </a>
      </footer>
    </template>

    <!-- Consent, then off to Didit -->
    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="dlg && v" class="fixed inset-0 z-[85] flex items-end justify-center bg-night/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" :aria-labelledby="`${titleId}-d`" @click.self="shut" @keydown.esc="shut">
          <form class="sheet-panel flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-panel bg-surface shadow-lift sm:max-h-[88dvh] sm:rounded-panel" @submit.prevent="agree && go(v.consent.version)">
            <div class="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" aria-hidden="true" />
            <header class="flex shrink-0 items-start gap-3 px-5 pb-2 pt-4 sm:px-6 sm:pt-6">
              <div class="min-w-0 flex-1">
                <h2 :id="`${titleId}-d`" class="font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ k('dlgTitle') }}</h2>
                <p class="mt-1.5 text-sm text-mute">{{ k('dlgText') }}</p>
              </div>
              <button type="button" class="-mr-1.5 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" :aria-label="t('common.close')" :disabled="busy" @click="shut"><X class="h-5 w-5" aria-hidden /></button>
            </header>
            <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">
              <ul class="mt-3 space-y-3">
                <li v-for="s in steps" :key="s.key" class="flex gap-3">
                  <span class="grid h-9 w-9 shrink-0 place-items-center rounded-ctl bg-tint text-ink-2"><component :is="s.icon" class="h-[1.125rem] w-[1.125rem]" aria-hidden /></span>
                  <p class="min-w-0 text-sm text-mute"><span class="block font-semibold text-ink">{{ k(`steps.${s.key}.title`) }}</span>{{ k(`steps.${s.key}.text`) }}</p>
                </li>
              </ul>
              <p class="mt-4 flex items-start gap-2 rounded-ctl bg-tint px-3 py-2.5 text-sm text-ink-2"><Camera class="mt-0.5 h-4 w-4 shrink-0 text-mute" aria-hidden /> {{ t('org.verify.tip') }}</p>
              <label class="mt-4 flex items-start gap-3 rounded-ctl p-1 text-sm">
                <input v-model="agree" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
                <i18n-t :keypath="business ? 'org.verify.business.agree' : 'org.verify.person.agree'" tag="span" scope="global" class="min-w-0 [overflow-wrap:anywhere]">
                  <template #privacy><a :href="v.consent.provider_privacy_url" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.verify.privacyLink') }}</a></template>
                  <template #terms><a :href="v.consent.provider_terms_url" target="_blank" rel="noopener" class="font-medium underline underline-offset-2">{{ t('org.verify.termsLink') }}</a></template>
                </i18n-t>
              </label>
            </div>
            <footer class="flex shrink-0 flex-col-reverse gap-2 border-t border-sep px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:gap-3 sm:px-6 sm:pb-6 sm:pt-4">
              <UiAppButton type="button" variant="soft" block :disabled="busy" @click="shut">{{ t('common.cancel') }}</UiAppButton>
              <UiAppButton type="submit" block :disabled="!agree || busy"><Loader2 v-if="busy" class="h-4 w-4 animate-spin" aria-hidden /> {{ t('org.verify.continue') }}</UiAppButton>
            </footer>
          </form>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<style scoped>
.sheet-enter-active, .sheet-leave-active { transition: opacity .2s ease; }
.sheet-enter-active .sheet-panel, .sheet-leave-active .sheet-panel { transition: transform .34s cubic-bezier(.32, .72, 0, 1); }
.sheet-enter-from, .sheet-leave-to { opacity: 0; }
.sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: translateY(100%); }
@media (min-width: 640px) { .sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: translateY(12px) scale(.98); } }
@media (prefers-reduced-motion: reduce) { .sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: none; } }
</style>
