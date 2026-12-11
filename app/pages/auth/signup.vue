<script setup lang="ts">
import type { SignupKind } from '~/composables/useAuth'
definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const localePath = useLocalePath()
const auth = useAuth()
const redirect = useAuthRedirect()
useHead(() => ({ title: `${t('auth.signup.title')} · Lykpass` }))

const kind = ref<SignupKind>(redirect.kind.value)
const kinds = computed(() => [{ id: 'organizer' as const, label: t('auth.signup.kind.organizer') }, { id: 'attendee' as const, label: t('auth.signup.kind.attendee') }])
const query = computed(() => ({ ...redirect.query.value, as: kind.value }))
// `?email=&name=`: from an order bought without an account ("keep your tickets in an account").
const route = useRoute()
const given = (v: unknown) => (typeof v === 'string' ? v.slice(0, 254) : '')
const f = reactive({ name: given(route.query.name), email: given(route.query.email), password: '' })
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)

const submit = async () => {
  reset()
  if (!f.name.trim()) fields.value.full_name = t('auth.err.name')
  if (!isEmail(f.email)) fields.value.email = t('auth.err.email')
  const pw = passwordProblem(f.password)
  if (pw) fields.value.password = t(`auth.err.password.${pw}`)
  if (Object.keys(fields.value).length) return
  busy.value = true
  try {
    await auth.register({ full_name: f.name.trim(), email: f.email.trim(), password: f.password }, kind.value)
    await navigateTo({ path: localePath('/auth/verify'), query: query.value })
  } catch (e) { fail(e) } finally { busy.value = false }
}
const google = async (idToken: string) => {
  reset(); busy.value = true
  try { await auth.loginWithGoogle(idToken, kind.value); await redirect.go(kind.value === 'organizer') } catch (e) { fail(e) } finally { busy.value = false }
}
</script>

<template>
  <div>
    <h1 class="font-display auth-title font-semibold">{{ kind === 'organizer' ? t('auth.signup.titleOrganizer') : t('auth.signup.title') }}</h1>
    <p class="mt-2 text-mute">{{ kind === 'organizer' ? t('auth.signup.subOrganizer') : t('auth.signup.sub') }}</p>
    <div class="mt-6 flex rounded-card bg-tint p-1" role="radiogroup" :aria-label="t('auth.signup.kind.label')">
      <button v-for="k in kinds" :key="k.id" type="button" role="radio" :aria-checked="kind === k.id" class="flex-1 rounded-ctl px-3 py-2.5 text-sm font-semibold leading-tight transition-colors duration-300" :class="kind === k.id ? 'bg-pick text-on-pick' : 'text-mute hover:text-ink'" @click="kind = k.id">{{ k.label }}</button>
    </div>
    <div class="mt-6">
      <AuthGoogleButton :divider="t('auth.orEmail')" @credential="google" />
      <form class="space-y-4" novalidate @submit.prevent="submit">
        <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
        <UiAppField v-model="f.name" :label="t('auth.fullName')" autocomplete="name" :error="fields.full_name" :maxlength="120" autofocus />
        <UiAppField v-model="f.email" :label="t('auth.email')" type="email" inputmode="email" autocomplete="email" :error="fields.email" />
        <UiAppField v-model="f.password" :label="t('auth.password')" type="password" autocomplete="new-password" :error="fields.password" :hint="t('auth.passwordHint')" />
        <UiAppButton type="submit" size="lg" block :disabled="busy">{{ busy ? t('auth.working') : t('auth.signup.submit') }}</UiAppButton>
      </form>
      <p class="mt-6 text-center text-[0.95rem] text-mute">{{ t('auth.signup.haveAccount') }} <NuxtLink :to="{ path: localePath('/auth/login'), query }" class="font-medium text-ink underline underline-offset-4 hover:text-brand-ink">{{ t('auth.signup.toLogin') }}</NuxtLink></p>
    </div>
  </div>
</template>
