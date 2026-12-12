<script setup lang="ts">
import { BadgeCheck, Landmark, Lock, Save, UserRound } from 'lucide-vue-next'
import type { OrganizerAccountType } from '~/utils/api'
// The real account: who signs in, and (in the organizer app) the profile attendees see. Both save to the API.
defineProps<{ /** Only who signs in: the buyer's own account page. */ personal?: boolean }>()
const { t, locale } = useI18n()
const auth = useAuth()
const toast = useToast()
const { confirm } = useConfirm()
const user = computed(() => auth.state.value.user)
const profile = computed(() => auth.state.value.organizer)
const { editsProfile } = useOrgRole()

/* ---- your account ---- */
const acct = reactive({ name: user.value?.full_name ?? '' })
// The stored copy is shown first and refreshed in the background: pick up a newer name unless they are typing one.
watch(() => user.value?.full_name, (now, was) => { if (acct.name.trim() === (was ?? '')) acct.name = now ?? '' })
const acctErr = useFormErrors()
const acctBusy = ref(false)
const acctDirty = computed(() => acct.name.trim() !== (user.value?.full_name ?? ''))
const saveAccount = async () => {
  acctErr.reset()
  if (!acct.name.trim()) { acctErr.fields.value.full_name = t('auth.err.name'); return }
  if (!(await confirm({ icon: Save, tone: 'neutral', title: t('confirm.settings.account.title'), body: t('confirm.settings.account.body', { name: acct.name.trim() }), confirmLabel: t('common.save') }))) return
  acctBusy.value = true
  try { toast.push((await auth.updateUser({ full_name: acct.name.trim() })).message) } catch (e) { acctErr.fail(e) } finally { acctBusy.value = false }
}

/* ---- organizer profile ---- */
const blank = () => ({
  type: (profile.value?.account_type ?? 'INDIVIDUAL') as OrganizerAccountType, name: profile.value?.display_name ?? '', legal: profile.value?.legal_name ?? '',
  country: profile.value?.country ?? '', phone: profile.value?.phone ?? '', site: profile.value?.website ?? '', reg: profile.value?.registration_number ?? '',
})
const f = ref(blank())
const snapshot = ref(JSON.stringify(blank()))
const dirty = computed(() => JSON.stringify(f.value) !== snapshot.value)
// A newer copy (refreshed in the background, or filled in by an identity check) replaces an untouched form.
watch(profile, () => { if (!dirty.value) { f.value = blank(); snapshot.value = JSON.stringify(f.value) } }, { deep: true })
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)
const corporate = computed(() => f.value.type === 'CORPORATE')
const types = computed(() => [
  { id: 'INDIVIDUAL' as const, icon: UserRound, title: t('auth.onboarding.type.individual.title') },
  { id: 'CORPORATE' as const, icon: Landmark, title: t('auth.onboarding.type.corporate.title') },
])
/** Going back to Individual drops the registered-business details on save, so say so before it happens. */
const losesBusiness = computed(() => !corporate.value && profile.value?.account_type === 'CORPORATE')
/** Payouts are paid to who was verified: a new account type, or new registered-business details, mean checking again. */
const same = (a?: string | null, b?: string | null) => (a ?? '').trim().replace(/\s+/g, ' ').toLowerCase() === (b ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
const rechecks = computed(() => {
  const p = profile.value
  if (!p) return false
  if (f.value.type !== p.account_type) return true
  return corporate.value && (!same(f.value.legal, p.legal_name) || !same(f.value.reg, p.registration_number))
})
/** The phone came from the identity check; typing another one drops that mark. */
const phoneHint = computed(() => {
  if (!profile.value?.phone_verified) return ''
  return f.value.phone.trim() === (profile.value.phone ?? '') ? t('settings.org.organizer.phoneVerified') : t('settings.org.organizer.phoneUnverify')
})
/**
 * The country is chosen once: it sets the currency, tax and payout provider. Only LykPass can change
 * it, so the field is read-only and offers a ready-to-send email instead.
 */
const supportEmail = String(useRuntimeConfig().public.supportEmail)
const countryName = computed(() => countryOptions(locale.value).find((c) => c.code === profile.value?.country)?.name ?? profile.value?.country ?? '')
const countryMail = computed(() => {
  const subject = t('settings.org.organizer.countryMailSubject', { org: profile.value?.display_name ?? '' })
  const body = t('settings.org.organizer.countryMailBody', { org: profile.value?.display_name ?? '', id: profile.value?.id ?? '', country: countryName.value })
  return `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
})
const saveOrganizer = async () => {
  reset()
  if (f.value.name.trim().length < 2) fields.value.display_name = t('auth.onboarding.err.name')
  if (corporate.value && f.value.legal.trim().length < 2) fields.value.legal_name = t('auth.onboarding.err.legal')
  if (!f.value.country) fields.value.country = t('auth.onboarding.err.country')
  if (Object.keys(fields.value).length) return
  if (!(await confirm({ icon: Save, tone: 'neutral', title: t('confirm.settings.organizer.title'), body: [losesBusiness.value ? t('settings.org.organizer.switchNote') : t('confirm.settings.organizer.body'), rechecks.value ? t('settings.org.organizer.recheckNote') : ''].filter(Boolean).join(' '), confirmLabel: t('common.save') }))) return
  busy.value = true
  try {
    await auth.saveOrganizer({
      account_type: f.value.type, display_name: f.value.name.trim(), country: f.value.country, phone: f.value.phone.trim() || null, website: f.value.site.trim() || null,
      legal_name: corporate.value ? f.value.legal.trim() : null, registration_number: corporate.value ? f.value.reg.trim() || null : null,
    })
    f.value = blank(); snapshot.value = JSON.stringify(f.value)
    toast.push(t('settings.org.organizer.saved'))
  } catch (e) { fail(e) } finally { busy.value = false }
}
</script>

<template>
  <div class="space-y-10">
    <section aria-labelledby="sa-h">
      <h3 id="sa-h" class="font-display text-xl font-semibold">{{ t('settings.org.account.title') }}</h3>
      <p class="mt-0.5 text-sm text-mute">{{ t('settings.org.account.sub') }}</p>
      <SettingsAvatarCard class="mt-4" />
      <form class="mt-4 space-y-4" novalidate @submit.prevent="saveAccount">
        <p v-if="acctErr.form.value" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ acctErr.form.value }}</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <UiAppField v-model="acct.name" :label="t('settings.profile.fullName')" autocomplete="name" :maxlength="120" :error="acctErr.fields.value.full_name" />
          <div>
            <p class="text-sm font-semibold">{{ t('settings.profile.email') }}</p>
            <p class="mt-1.5 flex min-h-[3.125rem] items-center gap-2 rounded-card border border-line bg-grp px-4 py-3"><span class="min-w-0 flex-1 truncate">{{ user?.email }}</span><span v-if="user?.email_verified" class="inline-flex shrink-0 items-center gap-1 rounded-tag bg-ok-tint px-2 py-0.5 text-xs font-semibold text-ok"><BadgeCheck class="h-3.5 w-3.5" aria-hidden /> {{ t('settings.org.account.verified') }}</span></p>
            <p class="mt-1.5 text-[0.82rem] text-mute">{{ t('settings.org.account.emailHint') }}</p>
          </div>
        </div>
        <UiAppButton type="submit" class="w-full sm:w-auto" :disabled="acctBusy || !acctDirty">{{ acctBusy ? t('auth.working') : t('settings.org.account.save') }}</UiAppButton>
      </form>
    </section>

    <!-- Only in an organizer account of their own; on someone else's team they read its name, logo and website. -->
    <SettingsOrgDetails v-if="!personal && !editsProfile" />
    <section v-else-if="profile && !personal" aria-labelledby="so-h">
      <h3 id="so-h" class="font-display text-xl font-semibold">{{ t('settings.org.organizer.title') }}</h3>
      <p class="mt-0.5 text-sm text-mute">{{ t('settings.org.organizer.sub') }}</p>
      <SettingsOrgLogo class="mt-4" />
      <form class="mt-4 space-y-4" novalidate @submit.prevent="saveOrganizer">
        <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
        <div>
          <p id="so-type" class="text-sm font-semibold">{{ t('auth.onboarding.type.label') }}</p>
          <div class="mt-1.5 flex max-w-full rounded-card bg-grp p-1 sm:inline-flex" role="radiogroup" aria-labelledby="so-type">
            <button v-for="o in types" :key="o.id" type="button" role="radio" :aria-checked="f.type === o.id" class="inline-flex min-w-0 items-center gap-2 rounded-ctl px-4 py-2 text-sm font-semibold transition-[color,background-color,border-color,opacity,transform] max-sm:min-h-10 max-sm:flex-1 max-sm:justify-center max-sm:px-2" :class="f.type === o.id ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="f.type = o.id"><component :is="o.icon" class="h-4 w-4 shrink-0" aria-hidden /> <span class="truncate">{{ o.title }}</span></button>
          </div>
          <p v-if="losesBusiness" class="mt-2 rounded-card bg-warn-tint p-3 text-sm text-warn" role="status">{{ t('settings.org.organizer.switchNote') }}</p>
          <p v-if="rechecks" class="mt-2 rounded-card bg-warn-tint p-3 text-sm text-warn" role="status">{{ t('settings.org.organizer.recheckNote') }}</p>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <UiAppField v-model="f.name" :label="corporate ? t('auth.onboarding.details.brand') : t('auth.onboarding.details.name')" :hint="t('auth.onboarding.details.nameHint')" autocomplete="organization" :maxlength="80" :error="fields.display_name" />
          <UiAppField v-if="corporate" v-model="f.legal" :label="t('auth.onboarding.details.legal')" :hint="t('auth.onboarding.details.legalHint')" :maxlength="160" :error="fields.legal_name" />
          <UiCountrySelect v-if="!profile" v-model="f.country" supported :label="t('auth.onboarding.details.country')" :placeholder="t('auth.onboarding.details.countryPlaceholder')" :error="fields.country" />
          <div v-else>
            <p id="org-country-l" class="text-sm font-semibold">{{ t('auth.onboarding.details.country') }}</p>
            <div class="mt-1.5 flex min-h-12 items-center gap-3 rounded-card border border-line bg-tint px-4 py-3 text-mute" role="textbox" aria-readonly="true" aria-labelledby="org-country-l" aria-describedby="org-country-h">
              <UiFlag :country="profile.country" />
              <span class="min-w-0 flex-1 truncate text-ink">{{ countryName }}</span>
              <Lock class="h-4 w-4 shrink-0" aria-hidden />
            </div>
            <p id="org-country-h" class="mt-1.5 text-[0.85rem] text-mute">{{ t('settings.org.organizer.countryLocked') }} <a :href="countryMail" class="mt-0.5 block w-fit max-w-full font-semibold text-ink underline underline-offset-2 [overflow-wrap:anywhere] hover:no-underline">{{ t('settings.org.organizer.countryEmail', { email: supportEmail }) }}</a></p>
            <p v-if="fields.country" class="mt-1.5 text-sm text-bad" role="alert">{{ fields.country }}</p>
          </div>
          <div>
            <UiAppField v-model="f.phone" :label="t('auth.onboarding.details.phone')" type="tel" inputmode="tel" autocomplete="tel" placeholder="+234 801 234 5678" optional :hint="phoneHint" :error="fields.phone" />
            <span v-if="profile.phone_verified && f.phone.trim() === (profile.phone ?? '')" class="mt-1.5 inline-flex items-center gap-1 rounded-tag bg-ok-tint px-2 py-0.5 text-xs font-semibold text-ok"><BadgeCheck class="h-3.5 w-3.5" aria-hidden /> {{ t('settings.org.account.verified') }}</span>
          </div>
          <UiAppField v-if="corporate" v-model="f.reg" :label="t('auth.onboarding.details.reg')" :maxlength="60" optional :error="fields.registration_number" />
          <UiAppField v-model="f.site" :label="t('auth.onboarding.details.website')" type="url" inputmode="url" autocomplete="url" placeholder="https://" optional :error="fields.website" />
        </div>
        <UiAppButton type="submit" class="w-full sm:w-auto" :disabled="busy || !dirty">{{ busy ? t('auth.working') : t('settings.org.organizer.save') }}</UiAppButton>
      </form>
    </section>
  </div>
</template>
