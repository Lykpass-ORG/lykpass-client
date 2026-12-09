<script setup lang="ts">
import { BadgeCheck, Building2, Pencil, Save, UserRound } from 'lucide-vue-next'
import type { OrganizerAccountType } from '~/utils/api'
// The organizer's real account: who signs in, and the profile attendees see. Both save to the API.
const { t } = useI18n()
const auth = useAuth()
const toast = useToast()
const { confirm } = useConfirm()
const user = computed(() => auth.state.value.user)
const profile = computed(() => auth.state.value.organizer)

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

/* ---- avatar: everyone starts with a random one of ours and can swap it here ---- */
const picking = ref(false)
const avatarBusy = ref(false)
const saveAvatar = async (key: string) => {
  avatarBusy.value = true
  try { await auth.updateUser({ avatar: key }); picking.value = false; toast.push(t('settings.avatar.saved')) }
  catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) }
  finally { avatarBusy.value = false }
}

/* ---- organizer profile ---- */
const blank = () => ({
  type: (profile.value?.account_type ?? 'INDIVIDUAL') as OrganizerAccountType, name: profile.value?.display_name ?? '', legal: profile.value?.legal_name ?? '',
  country: profile.value?.country ?? '', phone: profile.value?.phone ?? '', site: profile.value?.website ?? '', reg: profile.value?.registration_number ?? '',
})
const f = ref(blank())
const snapshot = ref(JSON.stringify(blank()))
const dirty = computed(() => JSON.stringify(f.value) !== snapshot.value)
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)
const corporate = computed(() => f.value.type === 'CORPORATE')
const types = computed(() => [
  { id: 'INDIVIDUAL' as const, icon: UserRound, title: t('auth.onboarding.type.individual.title') },
  { id: 'CORPORATE' as const, icon: Building2, title: t('auth.onboarding.type.corporate.title') },
])
/** Going back to Individual drops the registered-business details on save, so say so before it happens. */
const losesBusiness = computed(() => !corporate.value && profile.value?.account_type === 'CORPORATE')
const saveOrganizer = async () => {
  reset()
  if (f.value.name.trim().length < 2) fields.value.display_name = t('auth.onboarding.err.name')
  if (corporate.value && f.value.legal.trim().length < 2) fields.value.legal_name = t('auth.onboarding.err.legal')
  if (!f.value.country) fields.value.country = t('auth.onboarding.err.country')
  if (Object.keys(fields.value).length) return
  if (!(await confirm({ icon: Save, tone: 'neutral', title: t('confirm.settings.organizer.title'), body: losesBusiness.value ? t('settings.org.organizer.switchNote') : t('confirm.settings.organizer.body'), confirmLabel: t('common.save') }))) return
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
      <h3 id="sa-h" class="font-display text-xl font-bold">{{ t('settings.org.account.title') }}</h3>
      <p class="mt-0.5 text-sm text-mute">{{ t('settings.org.account.sub') }}</p>
      <div class="mt-4 flex items-center gap-4 rounded-[20px] bg-grp p-4">
        <button type="button" class="group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-grp" aria-haspopup="dialog" :aria-label="t('settings.avatar.change')" @click="picking = true">
          <UiAvatar :avatar="user?.avatar" :name="user?.full_name || user?.email" class="h-16 w-16 text-2xl sm:h-[4.5rem] sm:w-[4.5rem]" />
          <span class="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-surface text-ink shadow-soft ring-1 ring-sep transition-colors group-hover:bg-brand group-hover:text-on-brand"><Pencil class="h-3.5 w-3.5" aria-hidden /></span>
        </button>
        <div class="min-w-0 flex-1">
          <p class="font-semibold">{{ t('settings.avatar.title') }}</p>
          <p class="text-sm text-mute">{{ t('settings.avatar.sub') }}</p>
        </div>
        <UiAppButton variant="soft" class="max-sm:hidden" aria-haspopup="dialog" @click="picking = true">{{ t('settings.avatar.change') }}</UiAppButton>
      </div>
      <SettingsAvatarPicker v-model:open="picking" :current="user?.avatar" :name="user?.full_name || user?.email" :busy="avatarBusy" @save="saveAvatar" />
      <form class="mt-4 space-y-4" novalidate @submit.prevent="saveAccount">
        <p v-if="acctErr.form.value" class="rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ acctErr.form.value }}</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <UiAppField v-model="acct.name" :label="t('settings.profile.fullName')" autocomplete="name" :maxlength="120" :error="acctErr.fields.value.full_name" />
          <div>
            <p class="text-sm font-semibold">{{ t('settings.profile.email') }}</p>
            <p class="mt-1.5 flex min-h-[3.125rem] items-center gap-2 rounded-[14px] border border-line bg-grp px-4 py-3"><span class="min-w-0 flex-1 truncate">{{ user?.email }}</span><span v-if="user?.email_verified" class="inline-flex shrink-0 items-center gap-1 rounded-full bg-ok-tint px-2 py-0.5 text-xs font-semibold text-ok"><BadgeCheck class="h-3.5 w-3.5" aria-hidden /> {{ t('settings.org.account.verified') }}</span></p>
            <p class="mt-1.5 text-[0.82rem] text-mute">{{ t('settings.org.account.emailHint') }}</p>
          </div>
        </div>
        <UiAppButton type="submit" :disabled="acctBusy || !acctDirty">{{ acctBusy ? t('auth.working') : t('settings.org.account.save') }}</UiAppButton>
      </form>
    </section>

    <!-- Only for people with an organizer account of their own; a teammate of someone else's has no profile to edit. -->
    <section v-if="profile" aria-labelledby="so-h">
      <h3 id="so-h" class="font-display text-xl font-bold">{{ t('settings.org.organizer.title') }}</h3>
      <p class="mt-0.5 text-sm text-mute">{{ t('settings.org.organizer.sub') }}</p>
      <form class="mt-4 space-y-4" novalidate @submit.prevent="saveOrganizer">
        <p v-if="form" class="rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
        <div>
          <p id="so-type" class="text-sm font-semibold">{{ t('auth.onboarding.type.label') }}</p>
          <div class="mt-1.5 inline-flex max-w-full rounded-full bg-grp p-1" role="radiogroup" aria-labelledby="so-type">
            <button v-for="o in types" :key="o.id" type="button" role="radio" :aria-checked="f.type === o.id" class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all" :class="f.type === o.id ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="f.type = o.id"><component :is="o.icon" class="h-4 w-4" aria-hidden /> {{ o.title }}</button>
          </div>
          <p v-if="losesBusiness" class="mt-2 rounded-2xl bg-warn-tint p-3 text-sm text-warn" role="status">{{ t('settings.org.organizer.switchNote') }}</p>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <UiAppField v-model="f.name" :label="corporate ? t('auth.onboarding.details.brand') : t('auth.onboarding.details.name')" :hint="t('auth.onboarding.details.nameHint')" autocomplete="organization" :maxlength="80" :error="fields.display_name" />
          <UiAppField v-if="corporate" v-model="f.legal" :label="t('auth.onboarding.details.legal')" :hint="t('auth.onboarding.details.legalHint')" :maxlength="160" :error="fields.legal_name" />
          <UiCountrySelect v-model="f.country" :label="t('auth.onboarding.details.country')" :placeholder="t('auth.onboarding.details.countryPlaceholder')" :error="fields.country" />
          <UiAppField v-model="f.phone" :label="t('auth.onboarding.details.phone')" type="tel" inputmode="tel" autocomplete="tel" placeholder="+234 801 234 5678" optional :error="fields.phone" />
          <UiAppField v-if="corporate" v-model="f.reg" :label="t('auth.onboarding.details.reg')" :maxlength="60" optional :error="fields.registration_number" />
          <UiAppField v-model="f.site" :label="t('auth.onboarding.details.website')" type="url" inputmode="url" autocomplete="url" placeholder="https://" optional :error="fields.website" />
        </div>
        <UiAppButton type="submit" :disabled="busy || !dirty">{{ busy ? t('auth.working') : t('settings.org.organizer.save') }}</UiAppButton>
      </form>
    </section>
  </div>
</template>
