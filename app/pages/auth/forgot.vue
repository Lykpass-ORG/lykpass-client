<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const localePath = useLocalePath()
const auth = useAuth()
const { query, go } = useAuthRedirect()
const toast = useToast()
useHead(() => ({ title: `${t('auth.forgot.title')} · Lykpass` }))

const step = ref<'email' | 'reset'>('email')
const f = reactive({ email: '', code: '', password: '' })
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)

const send = async () => {
  reset()
  if (!isEmail(f.email)) { fields.value.email = t('auth.err.email'); return }
  busy.value = true
  try { await auth.forgotPassword(f.email.trim()); step.value = 'reset' } catch (e) { fail(e) } finally { busy.value = false }
}
const resend = async () => { reset(); try { const res = await auth.forgotPassword(f.email.trim()); toast.push(res.message) } catch (e) { fail(e) } }
const save = async () => {
  reset()
  if (f.code.length !== 6) fields.value.code = t('auth.err.code')
  const pw = passwordProblem(f.password)
  if (pw) fields.value.new_password = t(`auth.err.password.${pw}`)
  if (Object.keys(fields.value).length) return
  busy.value = true
  try { const res = await auth.resetPassword(f.email.trim(), f.code, f.password); toast.push(t('auth.forgot.done')); await go(res.user.roles.includes('ORGANIZER')) }
  catch (e) { fail(e) } finally { busy.value = false }
}
</script>

<template>
  <div>
    <NuxtLink :to="{ path: localePath('/auth/login'), query }" class="inline-flex items-center gap-1.5 text-sm font-semibold text-mute hover:text-ink"><ArrowLeft class="h-4 w-4" aria-hidden /> {{ t('auth.forgot.back') }}</NuxtLink>
    <h1 class="mt-5 font-display text-[2rem] font-extrabold leading-tight sm:text-[2.4rem]">{{ step === 'email' ? t('auth.forgot.title') : t('auth.forgot.resetTitle') }}</h1>
    <p class="mt-2 text-mute">
      <template v-if="step === 'email'">{{ t('auth.forgot.sub') }}</template>
      <i18n-t v-else keypath="auth.forgot.resetSub" scope="global"><template #email><strong class="break-all font-semibold text-ink">{{ f.email.trim() }}</strong></template></i18n-t>
    </p>
    <form v-if="step === 'email'" class="mt-8 space-y-4" novalidate @submit.prevent="send">
      <p v-if="form" class="rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
      <UiAppField v-model="f.email" :label="t('auth.email')" type="email" inputmode="email" autocomplete="email" :error="fields.email" autofocus />
      <UiAppButton type="submit" size="lg" block :disabled="busy">{{ busy ? t('auth.working') : t('auth.forgot.send') }}</UiAppButton>
    </form>
    <form v-else class="mt-8 space-y-5" novalidate @submit.prevent="save">
      <p v-if="form" class="rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
      <AuthCodeInput v-model="f.code" :label="t('auth.verify.code')" :error="fields.code" :disabled="busy" />
      <UiAppField v-model="f.password" :label="t('auth.forgot.newPassword')" type="password" autocomplete="new-password" :error="fields.new_password" :hint="t('auth.passwordHint')" />
      <UiAppButton type="submit" size="lg" block :disabled="busy">{{ busy ? t('auth.working') : t('auth.forgot.save') }}</UiAppButton>
      <p class="text-center text-[0.95rem] text-mute">{{ t('auth.verify.noCode') }} <button type="button" class="font-semibold text-ink underline decoration-brand decoration-2 underline-offset-4 hover:text-brand-ink" @click="resend">{{ t('auth.verify.resend') }}</button></p>
    </form>
  </div>
</template>
