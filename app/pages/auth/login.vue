<script setup lang="ts">
import { isApiError } from '~/utils/api'
definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const localePath = useLocalePath()
const auth = useAuth()
const { kind, query, go } = useAuthRedirect()
useHead(() => ({ title: `${t('auth.login.title')} · Lykpass` }))

const f = reactive({ email: '', password: '' })
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)
const toVerify = () => navigateTo({ path: localePath('/auth/verify'), query: query.value })

const submit = async () => {
  reset()
  if (!isEmail(f.email)) fields.value.email = t('auth.err.email')
  if (!f.password) fields.value.password = t('auth.err.passwordRequired')
  if (Object.keys(fields.value).length) return
  busy.value = true
  try { await auth.login(f.email.trim(), f.password, kind.value); await go() }
  catch (e) { if (isApiError(e) && e.code === 'EMAIL_NOT_VERIFIED') await toVerify(); else fail(e) }
  finally { busy.value = false }
}
const google = async (idToken: string) => {
  reset(); busy.value = true
  try { await auth.loginWithGoogle(idToken, kind.value); await go() } catch (e) { fail(e) } finally { busy.value = false }
}
</script>

<template>
  <div>
    <h1 class="font-display text-[2rem] font-extrabold leading-tight sm:text-[2.4rem]">{{ t('auth.login.title') }}</h1>
    <p class="mt-2 text-mute">{{ kind === 'organizer' ? t('auth.login.subOrganizer') : t('auth.login.sub') }}</p>
    <div class="mt-8">
      <AuthGoogleButton :divider="t('auth.orEmail')" @credential="google" />
      <form class="space-y-4" novalidate @submit.prevent="submit">
        <p v-if="form" class="rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
        <UiAppField v-model="f.email" :label="t('auth.email')" type="email" inputmode="email" autocomplete="email" :error="fields.email" autofocus />
        <div>
          <UiAppField v-model="f.password" :label="t('auth.password')" type="password" autocomplete="current-password" :error="fields.password" />
          <p class="mt-2 text-right text-sm"><NuxtLink :to="{ path: localePath('/auth/forgot'), query }" class="font-semibold text-brand-ink hover:underline">{{ t('auth.login.forgot') }}</NuxtLink></p>
        </div>
        <UiAppButton type="submit" size="lg" block :disabled="busy">{{ busy ? t('auth.working') : t('auth.login.submit') }}</UiAppButton>
      </form>
      <p class="mt-6 text-center text-[0.95rem] text-mute">{{ t('auth.login.noAccount') }} <NuxtLink :to="{ path: localePath('/auth/signup'), query }" class="font-semibold text-ink underline decoration-brand decoration-2 underline-offset-4 hover:text-brand-ink">{{ t('auth.login.toSignup') }}</NuxtLink></p>
    </div>
  </div>
</template>
