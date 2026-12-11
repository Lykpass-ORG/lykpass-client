<script setup lang="ts">
import { ArrowLeft, ArrowRight, Landmark, ChevronDown, UserRound } from 'lucide-vue-next'
import type { OrganizerAccountType } from '~/utils/api'
// Two short steps, then straight to the dashboard: who you are, and the name people will see.
// Bank and identity details are asked for at the first payout, never here.
definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const localePath = useLocalePath()
const auth = useAuth()
const toast = useToast()
useHead(() => ({ title: `${t('auth.onboarding.pageTitle')} · Lykpass` }))

const user = computed(() => auth.state.value.user)
const step = ref<0 | 1>(0)
const dir = ref<'fwd' | 'back'>('fwd')
const f = reactive({ type: '' as OrganizerAccountType | '', name: '', legal: '', country: '', phone: '', website: '', reg: '' })
const more = ref(false)
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)
// The guess is only offered when LykPass is open in that country, and never over a choice already made.
const supported = useCountries()
onMounted(async () => {
  const guess = guessCountry()
  if (!guess) return
  await supported.load()
  if (!f.country && supported.countries.value?.some((c) => c.code === guess)) f.country = guess
})

const types = computed(() => [
  { id: 'INDIVIDUAL' as const, icon: UserRound, title: t('auth.onboarding.type.individual.title'), body: t('auth.onboarding.type.individual.body') },
  { id: 'CORPORATE' as const, icon: Landmark, title: t('auth.onboarding.type.corporate.title'), body: t('auth.onboarding.type.corporate.body') },
])
const corporate = computed(() => f.type === 'CORPORATE')
const pick = (type: OrganizerAccountType) => {
  // An individual usually hosts under their own name, so offer it; a business types its brand.
  if (type === 'INDIVIDUAL' && !f.name) f.name = user.value?.full_name ?? ''
  if (type === 'CORPORATE' && f.type === 'INDIVIDUAL' && f.name === (user.value?.full_name ?? '')) f.name = ''
  f.type = type; reset(); dir.value = 'fwd'; step.value = 1
}
const back = () => { reset(); dir.value = 'back'; step.value = 0 }

const submit = async () => {
  reset()
  if (!f.type) return back()
  if (f.name.trim().length < 2) fields.value.display_name = t('auth.onboarding.err.name')
  if (corporate.value && f.legal.trim().length < 2) fields.value.legal_name = t('auth.onboarding.err.legal')
  if (!f.country) fields.value.country = t('auth.onboarding.err.country')
  if (Object.keys(fields.value).length) return
  busy.value = true
  try {
    const res = await auth.saveOrganizer({
      account_type: f.type, display_name: f.name.trim(), country: f.country, phone: f.phone.trim() || null, website: f.website.trim() || null,
      legal_name: corporate.value ? f.legal.trim() : null, registration_number: corporate.value ? f.reg.trim() || null : null,
    })
    toast.push(res.message)
    await navigateTo(localePath('/organizer'), { replace: true })
  } catch (e) {
    fail(e)
    if (fields.value.phone || fields.value.website || fields.value.registration_number) more.value = true
  } finally { busy.value = false }
}
const confirming = ref(false)
const signedOut = () => navigateTo(localePath('/auth/login'), { replace: true })
</script>

<template>
  <div>
    <p class="meta flex items-center gap-2" aria-live="polite">
      <span class="flex gap-1.5" aria-hidden="true"><span v-for="i in 2" :key="i" class="h-0.5 w-6 transition-colors duration-300" :class="i - 1 <= step ? 'bg-ink' : 'bg-line'" /></span>
      {{ t('auth.onboarding.progress', { n: step + 1, total: 2 }) }}
    </p>
    <Transition :name="dir" mode="out-in">
      <section v-if="step === 0" key="type" class="mt-5">
        <h1 class="font-display auth-title font-semibold">{{ t('auth.onboarding.type.title') }}</h1>
        <p class="mt-2 text-mute">{{ t('auth.onboarding.type.sub') }}</p>
        <div class="mt-7 space-y-3" role="group" :aria-label="t('auth.onboarding.type.label')">
          <button v-for="o in types" :key="o.id" type="button" :aria-pressed="f.type === o.id" class="group flex w-full items-center gap-4 rounded-card border bg-surface p-4 text-left transition-[border-color,background-color] duration-150 hover:border-ink sm:p-5"
            :class="f.type === o.id ? 'border-ink bg-tint' : 'border-line'" @click="pick(o.id)">
            <component :is="o.icon" class="h-6 w-6 shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
            <span class="min-w-0 flex-1"><span class="block font-display text-2xl font-semibold leading-tight">{{ o.title }}</span><span class="mt-0.5 block text-[0.92rem] leading-snug text-mute">{{ o.body }}</span></span>
            <ArrowRight class="h-5 w-5 shrink-0 text-mute transition-colors group-hover:text-ink" :stroke-width="1.5" aria-hidden />
          </button>
        </div>
        <p class="mt-6 text-[0.85rem] text-mute">{{ t('auth.onboarding.type.note') }}</p>
      </section>

      <section v-else key="details" class="mt-5">
        <h1 class="font-display auth-title font-semibold">{{ corporate ? t('auth.onboarding.details.titleCorporate') : t('auth.onboarding.details.titleIndividual') }}</h1>
        <p class="mt-2 text-mute">{{ t('auth.onboarding.details.sub') }}</p>
        <form class="mt-7 space-y-4" novalidate @submit.prevent="submit">
          <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
          <UiAppField v-model="f.name" :label="corporate ? t('auth.onboarding.details.brand') : t('auth.onboarding.details.name')" :hint="t('auth.onboarding.details.nameHint')" autocomplete="organization" :maxlength="80" :error="fields.display_name" autofocus />
          <UiAppField v-if="corporate" v-model="f.legal" :label="t('auth.onboarding.details.legal')" :hint="t('auth.onboarding.details.legalHint')" :maxlength="160" :error="fields.legal_name" />
          <UiCountrySelect v-model="f.country" supported :label="t('auth.onboarding.details.country')" :placeholder="t('auth.onboarding.details.countryPlaceholder')" :error="fields.country" />
          <p class="-mt-2 text-[0.85rem] text-mute">{{ t('settings.org.organizer.countryFinal') }}</p>
          <div>
            <button type="button" class="flex min-h-10 items-center gap-1.5 text-sm font-semibold text-mute hover:text-ink" :aria-expanded="more" aria-controls="ob-more" @click="more = !more"><ChevronDown class="h-4 w-4 transition-transform duration-300" :class="more ? 'rotate-180' : ''" aria-hidden />{{ t('auth.onboarding.details.more') }}</button>
            <div id="ob-more" class="grid transition-[grid-template-rows] duration-300 ease-expo" :class="more ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
              <div class="-mx-1.5 overflow-hidden px-1.5" :inert="!more">
                <div class="space-y-4 pb-1.5 pt-4">
                  <UiAppField v-model="f.phone" :label="t('auth.onboarding.details.phone')" type="tel" inputmode="tel" autocomplete="tel" placeholder="+234 801 234 5678" optional :error="fields.phone" />
                  <UiAppField v-if="corporate" v-model="f.reg" :label="t('auth.onboarding.details.reg')" :maxlength="60" optional :error="fields.registration_number" />
                  <UiAppField v-model="f.website" :label="t('auth.onboarding.details.website')" type="url" inputmode="url" autocomplete="url" placeholder="https://" optional :error="fields.website" />
                </div>
              </div>
            </div>
          </div>
          <div class="flex gap-3 pt-2">
            <UiAppButton variant="soft" size="lg" :disabled="busy" :aria-label="t('common.back')" @click="back"><ArrowLeft class="h-5 w-5" aria-hidden /></UiAppButton>
            <UiAppButton type="submit" size="lg" block class="max-[380px]:px-3 max-[380px]:text-[0.95rem]" :disabled="busy">{{ busy ? t('auth.working') : t('auth.onboarding.details.submit') }}</UiAppButton>
          </div>
          <p class="text-center text-[0.85rem] text-mute">{{ t('auth.onboarding.details.payoutNote') }}</p>
        </form>
      </section>
    </Transition>
    <p class="mt-6 text-center text-[0.85rem] text-mute [overflow-wrap:anywhere]">{{ t('auth.onboarding.signedInAs', { email: user?.email ?? '' }) }} <button type="button" class="-my-2 inline-flex min-h-10 items-center font-semibold hover:text-ink hover:underline" aria-haspopup="dialog" @click="confirming = true">{{ t('auth.signOut') }}</button></p>
    <AuthSignOutDialog v-model:open="confirming" @done="signedOut" />
  </div>
</template>
