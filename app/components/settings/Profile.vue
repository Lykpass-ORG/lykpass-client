<script setup lang="ts">
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const a = useAccount(props.scope)
const toast = useToast()
// Signed in for real: show the person's own avatar, with the picker to change it.
const auth = useAuth()
const { t } = useI18n()
const f = reactive({ name: a.value.name, email: a.value.emailPending ?? a.value.email, phone: a.value.phone, dob: a.value.dob })
const touched = ref(false)
const errs = computed(() => ({
  name: f.name.trim().split(/\s+/).filter(Boolean).length < 2 ? t('settings.profile.err.name') : '',
  email: !/^\S+@\S+\.\S+$/.test(f.email.trim()) ? t('settings.profile.err.email') : '',
  phone: f.phone && !/^\+?[0-9 ()-]{7,16}$/.test(f.phone.trim()) ? t('settings.profile.err.phone') : '',
  dob: props.scope === 'attendee' && f.dob && (new Date(f.dob) > new Date() || new Date().getFullYear() - new Date(f.dob).getFullYear() > 120) ? t('settings.profile.err.dob') : '',
}))
const bad = computed(() => Object.values(errs.value).some(Boolean))
const age = computed(() => { if (!f.dob) return null; const d = new Date(f.dob); const n = new Date(); let y = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) y--; return y })
const save = () => {
  touched.value = true
  if (bad.value) return
  const email = f.email.trim()
  a.value.name = f.name.trim(); a.value.phone = f.phone.trim(); a.value.dob = f.dob
  if (email.toLowerCase() !== a.value.email.toLowerCase()) { a.value.emailPending = email; toast.push(t('settings.profile.toast.checkEmail', { email, current: a.value.email })) }
  else { a.value.emailPending = undefined; toast.push(t('settings.profile.toast.saved')) }
}
const confirmEmail = () => { if (a.value.emailPending) { a.value.email = a.value.emailPending; a.value.emailPending = undefined; toast.push(t('settings.profile.toast.emailConfirmed')) } }
const cls = (e: string) => ['mt-1.5 w-full rounded-card border bg-paper px-4 py-3 field-draw focus:outline-none', touched.value && e ? 'border-bad' : 'border-line']
</script>

<template>
  <form class="space-y-5" novalidate @submit.prevent="save">
    <SettingsAvatarCard v-if="auth.signedIn.value" />
    <div v-else class="flex items-center gap-4"><span class="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-night font-display text-2xl font-semibold text-white" aria-hidden="true">{{ (f.name || a.email).slice(0, 1).toUpperCase() }}</span><div class="min-w-0"><p class="font-semibold [overflow-wrap:anywhere]">{{ a.name || t('settings.profile.yourName') }}</p><p class="text-sm text-mute [overflow-wrap:anywhere]">{{ a.email || t('settings.profile.noEmail') }}</p></div></div>
    <div class="grid gap-4 sm:grid-cols-2">
      <div><label for="pf-n" class="text-sm font-medium">{{ t('settings.profile.fullName') }}</label><input id="pf-n" v-model="f.name" autocomplete="name" autocapitalize="words" enterkeyhint="next" :class="cls(errs.name)" /><p v-if="touched && errs.name" class="mt-1 text-sm text-bad">{{ errs.name }}</p></div>
      <div><label for="pf-e" class="text-sm font-medium">{{ t('settings.profile.email') }}</label><input id="pf-e" v-model="f.email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" enterkeyhint="next" :class="cls(errs.email)" /><p v-if="touched && errs.email" class="mt-1 text-sm text-bad">{{ errs.email }}</p></div>
      <div><label for="pf-p" class="text-sm font-medium">{{ t('settings.profile.phone') }} <span class="font-normal text-mute">{{ t('settings.profile.optional') }}</span></label><input id="pf-p" v-model="f.phone" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="done" :class="cls(errs.phone)" placeholder="+234…" /><p v-if="touched && errs.phone" class="mt-1 text-sm text-bad">{{ errs.phone }}</p></div>
      <div v-if="scope === 'attendee'"><label for="pf-d" class="text-sm font-medium">{{ t('settings.profile.dob') }}</label><input id="pf-d" v-model="f.dob" type="date" autocomplete="bday" :class="cls(errs.dob)" /><p v-if="touched && errs.dob" class="mt-1 text-sm text-bad">{{ errs.dob }}</p><p v-else class="mt-1 text-xs text-mute">{{ t('settings.profile.dobHint') }}<template v-if="age !== null"> {{ t('settings.profile.age', { n: age }) }}</template></p></div>
    </div>
    <p v-if="a.emailPending" class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card bg-warn-tint p-3.5 text-sm text-warn [overflow-wrap:anywhere]" role="status">{{ t('settings.profile.pending', { email: a.emailPending }) }} <button type="button" class="-my-2 inline-flex min-h-10 items-center font-semibold underline" @click="confirmEmail">{{ t('settings.profile.clickedLink') }}</button></p>
    <UiAppButton type="submit" size="lg" class="w-full sm:w-auto">{{ t('settings.profile.save') }}</UiAppButton>
  </form>
</template>
