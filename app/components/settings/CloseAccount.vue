<script setup lang="ts">
import { CalendarClock, CircleCheck, CircleX, RefreshCw, ShieldCheck, Store, Ticket, UserX, Users } from 'lucide-vue-next'
import type { ApiClosure, ApiClosureBlocker } from '~/utils/api'

/**
 * Closing your own account. Opened first: what is in the way, or what goes, what stays and what happens
 * to tickets, organizers and teams. Then the password (or an emailed code), and one last question.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const orgPath = useOrgPath()
const auth = useAuth()
const { confirm } = useConfirm()
const open = ref(false)
const closure = ref<ApiClosure | null>(null)
const failed = ref('')
const loading = ref(false)

/* ---- proof that it is them ---- */
const { fields, form, reset, fail } = useFormErrors()
const proof = reactive({ password: '', code: '' })
const byCode = ref(false)
const sent = ref('')
const resendAt = ref(0)
const busy = ref<'code' | 'close' | ''>('')
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => { tick = setInterval(() => (now.value = Date.now()), 1000) })
onBeforeUnmount(() => clearInterval(tick))
const wait = computed(() => Math.max(0, Math.ceil((resendAt.value - now.value) / 1000)))

const load = async () => {
  loading.value = true
  failed.value = ''
  try {
    closure.value = await auth.closure()
    if (!closure.value.has_password) byCode.value = true
  } catch (e) { failed.value = isApiError(e) && e.message ? e.message : t('auth.err.network') } finally { loading.value = false }
}
const start = async () => {
  open.value = true
  void load()
  await nextTick()
  document.getElementById('close-h')?.focus()
}
const stop = () => { open.value = false; closure.value = null; byCode.value = false; proof.password = ''; proof.code = ''; sent.value = ''; reset() }

const whenIs = (b: ApiClosure['upcoming'][number]) => fmtDate(b.starts_at, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, b.timezone)
const names = (list: { name: string }[]) => new Intl.ListFormat(intlLocale(), { type: 'conjunction' }).format(list.map((o) => o.name))
/** Where a blocker can be settled, if that is on one of our pages. */
const fixAt = (b: ApiClosureBlocker) => {
  if (!b.organizer_id) return null
  if (b.reason === 'EVENTS_LIVE') return { to: orgPath('/organizer/events', b.organizer_id), label: t('closing.blocked.events') }
  if (b.reason === 'MONEY_OWED' || b.reason === 'PAYOUT_ON_ITS_WAY' || b.reason === 'DISPUTES_OPEN') return { to: orgPath('/organizer/payouts', b.organizer_id), label: t('closing.blocked.payouts') }
  return null
}

const sendCode = async () => {
  if (busy.value) return
  reset()
  busy.value = 'code'
  try {
    const pending = await auth.sendClosingCode()
    byCode.value = true
    sent.value = pending.email
    proof.code = ''
    now.value = Date.now()
    resendAt.value = now.value + pending.resend_available_in * 1000
  } catch (e) { fail(e) } finally { busy.value = '' }
}
const usePassword = () => { reset(); byCode.value = false; proof.code = '' }
const close = async () => {
  if (busy.value || !closure.value || (byCode.value && !sent.value)) return
  reset()
  if (byCode.value && proof.code.length !== 6) { fields.value.code = t('auth.err.code'); return }
  if (!byCode.value && !proof.password) { fields.value.password = t('auth.err.passwordRequired'); return }
  if (!(await confirm({ icon: UserX, title: t('closing.confirm.title'), body: t('closing.confirm.body', { n: closure.value.undo_days }), confirmLabel: t('closing.submit'), cancelLabel: t('closing.keep') }))) return
  busy.value = 'close'
  try {
    await auth.closeAccount(byCode.value ? { code: proof.code } : { password: proof.password })
    await navigateTo(localePath('/account/closed'), { replace: true })
  } catch (e) {
    // Something came in meanwhile (a sale, a refund): show what has to be settled.
    if (isApiError(e) && e.code === 'ACCOUNT_CLOSURE_BLOCKED') { await load(); return }
    fail(e)
    // A wrong password or code comes back as a form-level error; it belongs under its field.
    const at = isApiError(e) ? { INVALID_CURRENT_PASSWORD: 'password', INVALID_CODE: 'code', CODE_EXPIRED: 'code', TOO_MANY_ATTEMPTS: 'code' }[e.code] : undefined
    if (form.value && at) { fields.value = { [at]: form.value }; form.value = '' }
    if (at === 'code') proof.code = ''
  } finally { busy.value = '' }
}
</script>

<template>
  <section aria-labelledby="close-h">
    <h3 id="close-h" tabindex="-1" class="font-display text-xl font-semibold outline-none">{{ t('closing.title') }}</h3>
    <p class="mt-0.5 text-pretty text-sm text-mute">{{ t('closing.sub') }}</p>
    <UiAppButton v-if="!open" class="mt-4 w-full !whitespace-normal sm:w-auto" variant="soft" @click="start">{{ t('closing.start') }}</UiAppButton>

    <div v-else-if="failed" class="mt-4 rounded-card bg-surface p-4 text-sm ring-1 ring-sep" role="alert">
      <p class="[overflow-wrap:anywhere]">{{ failed }}</p>
      <UiAppButton class="mt-3" variant="soft" :disabled="loading" @click="load"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('common.retry') }}</UiAppButton>
    </div>
    <div v-else-if="!closure" class="mt-4 h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />

    <div v-else-if="!closure.can_close" class="mt-4 rounded-card bg-surface ring-1 ring-sep">
      <div class="p-4 sm:p-5" role="status"><h4 class="text-balance font-semibold">{{ t('closing.blocked.title') }}</h4><p class="mt-1 text-pretty text-sm text-mute">{{ t('closing.blocked.body') }}</p></div>
      <ul class="border-t border-sep">
        <li v-for="(b, i) in closure.blockers" :key="i" class="px-4 py-3.5 text-sm sm:px-5" :class="i ? 'border-t border-sep' : ''">
          <p v-if="b.organizer_name" class="text-mute [overflow-wrap:anywhere]">{{ b.organizer_name }}</p>
          <p class="text-pretty [overflow-wrap:anywhere]">{{ b.message }}</p>
          <NuxtLink v-if="fixAt(b)" :to="fixAt(b)!.to" class="mt-1.5 inline-block font-medium text-brand-ink underline underline-offset-4 pointer-coarse:py-1.5">{{ fixAt(b)!.label }}</NuxtLink>
        </li>
      </ul>
      <div class="flex flex-col gap-2.5 border-t border-sep p-4 sm:flex-row sm:px-5">
        <UiAppButton variant="soft" class="!whitespace-normal" :disabled="loading" @click="load"><RefreshCw class="h-4 w-4 shrink-0" aria-hidden /> {{ loading ? t('auth.working') : t('closing.blocked.again') }}</UiAppButton>
        <UiAppButton variant="ghost" class="!whitespace-normal" @click="stop">{{ t('closing.keep') }}</UiAppButton>
      </div>
    </div>

    <form v-else class="mt-4 rounded-card bg-surface ring-1 ring-sep" novalidate @submit.prevent="close">
      <div class="grid gap-6 p-4 sm:grid-cols-2 sm:p-5">
        <div class="min-w-0">
          <h4 class="flex items-start gap-2 font-semibold"><CircleX class="mt-0.5 h-5 w-5 shrink-0 text-bad" aria-hidden /><span class="min-w-0">{{ t('closing.gone.title', { n: closure.undo_days }) }}</span></h4>
          <ul class="mt-2 list-disc space-y-1.5 pl-5 text-pretty text-sm marker:text-mute">
            <li v-for="k in ['profile', 'activity', 'signin']" :key="k">{{ t(`closing.gone.${k}`) }}</li>
            <li v-if="closure.organizers.length">{{ t('closing.gone.organizer') }}</li>
          </ul>
        </div>
        <div class="min-w-0">
          <h4 class="flex items-start gap-2 font-semibold"><ShieldCheck class="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden /><span class="min-w-0">{{ t('closing.kept.title') }}</span></h4>
          <ul class="mt-2 list-disc space-y-1.5 pl-5 text-pretty text-sm marker:text-mute"><li v-for="k in ['orders', 'consent', 'history']" :key="k">{{ t(`closing.kept.${k}`) }}</li></ul>
        </div>
      </div>
      <ul class="space-y-4 border-t border-sep p-4 text-sm sm:p-5">
        <li class="flex gap-3"><CalendarClock class="mt-0.5 h-5 w-5 shrink-0 text-mute" aria-hidden /><p class="min-w-0 text-pretty">{{ t('closing.undo', { n: closure.undo_days }) }}</p></li>
        <li class="flex gap-3">
          <Ticket class="mt-0.5 h-5 w-5 shrink-0 text-mute" aria-hidden />
          <div class="min-w-0">
            <p class="text-pretty">{{ t('closing.tickets') }}</p>
            <ul v-if="closure.upcoming.length" class="mt-1.5 space-y-1"><li v-for="(b, i) in closure.upcoming" :key="i" class="[overflow-wrap:anywhere]"><span class="font-medium">{{ b.title }}</span> <span class="text-mute">· {{ whenIs(b) }}</span></li></ul>
          </div>
        </li>
        <li v-if="closure.organizers.length" class="flex gap-3"><Store class="mt-0.5 h-5 w-5 shrink-0 text-mute" aria-hidden /><p class="min-w-0 text-pretty [overflow-wrap:anywhere]">{{ t('closing.organizers', { names: names(closure.organizers) }, closure.organizers.length) }}</p></li>
        <li v-if="closure.teams.length" class="flex gap-3"><Users class="mt-0.5 h-5 w-5 shrink-0 text-mute" aria-hidden /><p class="min-w-0 text-pretty [overflow-wrap:anywhere]">{{ t('closing.teams', { names: names(closure.teams) }, closure.teams.length) }}</p></li>
      </ul>

      <div class="border-t border-sep p-4 sm:p-5"><div class="max-w-md space-y-4">
        <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
        <!-- Lets password managers pair the password with the right account. -->
        <input type="email" :value="auth.state.value.user?.email" autocomplete="username" class="sr-only" tabindex="-1" aria-hidden="true" readonly>
        <template v-if="!byCode">
          <UiAppField v-model="proof.password" :label="t('closing.proof.password')" type="password" autocomplete="current-password" :error="fields.password" />
          <button type="button" class="text-left text-sm font-medium text-brand-ink underline-offset-4 hover:underline disabled:opacity-50 max-sm:min-h-10" :disabled="!!busy" @click="sendCode">{{ t('closing.proof.useCode') }}</button>
        </template>
        <template v-else-if="!sent">
          <p class="text-pretty text-sm [overflow-wrap:anywhere]">{{ t('closing.proof.codeNeeded', { email: auth.state.value.user?.email ?? '' }) }}</p>
          <UiAppButton variant="outline" class="w-full !whitespace-normal sm:w-auto" :disabled="!!busy" @click="sendCode">{{ busy === 'code' ? t('auth.working') : t('closing.proof.send') }}</UiAppButton>
        </template>
        <template v-else>
          <p class="flex gap-2 text-sm" role="status"><CircleCheck class="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden /><span class="min-w-0 text-pretty [overflow-wrap:anywhere]">{{ t('closing.proof.sent', { email: sent }) }}</span></p>
          <AuthCodeInput v-model="proof.code" :label="t('auth.verify.code')" :error="fields.code" :disabled="!!busy" />
          <div class="flex flex-col items-start gap-2 text-left text-sm text-mute">
            <p v-if="wait">{{ t('auth.verify.resendIn', { n: wait }) }}</p>
            <button v-else type="button" class="text-left font-medium text-ink underline underline-offset-4 hover:text-brand-ink max-sm:min-h-10" :disabled="!!busy" @click="sendCode">{{ t('auth.verify.resend') }}</button>
            <button v-if="closure.has_password" type="button" class="text-left font-medium text-ink underline underline-offset-4 hover:text-brand-ink max-sm:min-h-10" :disabled="!!busy" @click="usePassword">{{ t('closing.proof.usePassword') }}</button>
          </div>
        </template>
        <div class="flex flex-col gap-2.5 sm:flex-row">
          <UiAppButton v-if="!byCode || sent" type="submit" variant="night" class="!whitespace-normal" :disabled="!!busy">{{ busy === 'close' ? t('auth.working') : t('closing.submit') }}</UiAppButton>
          <UiAppButton variant="soft" class="!whitespace-normal" :disabled="!!busy" @click="stop">{{ t('closing.keep') }}</UiAppButton>
        </div>
      </div></div>
    </form>
  </section>
</template>
