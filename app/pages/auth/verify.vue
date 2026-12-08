<script setup lang="ts">
import { MailCheck } from 'lucide-vue-next'
import { isApiError } from '~/utils/api'
definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const localePath = useLocalePath()
const auth = useAuth()
const { query, go } = useAuthRedirect()
const toast = useToast()
useHead(() => ({ title: `${t('auth.verify.title')} · Lykpass` }))

// Opened directly, with no email waiting for a code: there is nothing to verify here.
const email = ref(auth.pending.value?.email ?? '')
if (!email.value) await navigateTo({ path: localePath('/auth/login'), query: query.value }, { replace: true })

const code = ref('')
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => { tick = setInterval(() => (now.value = Date.now()), 1000) })
onBeforeUnmount(() => clearInterval(tick))
const wait = computed(() => Math.max(0, Math.ceil(((auth.pending.value?.resendAt ?? 0) - now.value) / 1000)))

const submit = async (value = code.value) => {
  if (busy.value) return
  reset()
  if (value.length !== 6) { fields.value.code = t('auth.err.code'); return }
  const organizer = auth.pending.value?.kind === 'organizer'
  busy.value = true
  try { const res = await auth.verifyEmail(value); if (res.user.full_name) toast.push(t('auth.verify.welcome', { name: res.user.full_name.split(' ')[0] })); await go(organizer) }
  catch (e) {
    code.value = ''
    // Already verified (a second tab, or the link was used twice): just sign in.
    if (isApiError(e) && e.code === 'EMAIL_ALREADY_VERIFIED') { auth.setPending(null); await navigateTo({ path: localePath('/auth/login'), query: query.value }); return }
    fail(e)
  } finally { busy.value = false }
}
const resend = async () => {
  reset()
  try { await auth.resendCode(); now.value = Date.now(); toast.push(t('auth.verify.resent')) } catch (e) { fail(e) }
}
const restart = async () => { auth.setPending(null); await navigateTo({ path: localePath('/auth/signup'), query: query.value }) }
</script>

<template>
  <div v-if="email">
    <span class="grid h-12 w-12 place-items-center rounded-full bg-tint text-brand-ink"><MailCheck class="h-6 w-6" aria-hidden /></span>
    <h1 class="mt-5 font-display text-[2rem] font-extrabold leading-tight sm:text-[2.4rem]">{{ t('auth.verify.title') }}</h1>
    <p class="mt-2 text-mute"><i18n-t keypath="auth.verify.sub" scope="global"><template #email><strong class="break-all font-semibold text-ink">{{ email }}</strong></template></i18n-t></p>
    <form class="mt-8 space-y-5" novalidate @submit.prevent="submit()">
      <p v-if="form" class="rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
      <AuthCodeInput v-model="code" :label="t('auth.verify.code')" :error="fields.code" :disabled="busy" @complete="submit" />
      <UiAppButton type="submit" size="lg" block :disabled="busy || code.length !== 6">{{ busy ? t('auth.working') : t('auth.verify.submit') }}</UiAppButton>
    </form>
    <p class="mt-6 text-center text-[0.95rem] text-mute" aria-live="polite">
      <template v-if="wait">{{ t('auth.verify.resendIn', { n: wait }) }}</template>
      <template v-else>{{ t('auth.verify.noCode') }} <button type="button" class="font-semibold text-ink underline decoration-brand decoration-2 underline-offset-4 hover:text-brand-ink" @click="resend">{{ t('auth.verify.resend') }}</button></template>
    </p>
    <p class="mt-2 text-center text-[0.95rem] text-mute"><button type="button" class="hover:text-ink hover:underline" @click="restart">{{ t('auth.verify.wrongEmail') }}</button></p>
  </div>
</template>
