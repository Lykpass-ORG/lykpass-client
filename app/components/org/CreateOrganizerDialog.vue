<script setup lang="ts">
import { Building2, Landmark, UserRound } from 'lucide-vue-next'
import type { OrganizerAccountType, OrganizerProfile } from '~/utils/api'
/**
 * "New organizer": open another organizer under this account, then work in it straight away.
 * One short form (the same rules as onboarding); phone, website and paperwork wait for settings.
 */
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [profile: OrganizerProfile] }>()
const { t } = useI18n()
const auth = useAuth()
const toast = useToast()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)

const f = reactive({ type: 'INDIVIDUAL' as OrganizerAccountType, name: '', legal: '', country: '' })
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)
const corporate = computed(() => f.type === 'CORPORATE')
const types = computed(() => [
  { id: 'INDIVIDUAL' as const, icon: UserRound, title: t('org.workspace.create.individual') },
  { id: 'CORPORATE' as const, icon: Landmark, title: t('org.workspace.create.corporate') },
])
// Most people open another organizer for the same person or business, often in another country: start from
// their own organizer (never a team they only joined), in the country they already work in. "Start blank" clears it.
const source = computed(() => auth.state.value.organizer ?? null)
const prefilled = ref(false)
const fill = (from: OrganizerProfile | null) => {
  reset()
  prefilled.value = !!from
  Object.assign(f, {
    type: from?.account_type ?? 'INDIVIDUAL', name: from?.display_name ?? '', legal: from?.legal_name ?? '',
    country: auth.activeWorkspace.value?.country ?? from?.country ?? source.value?.country ?? '',
  })
}
watch(open, (v) => { if (v) fill(source.value) })
// Clears the borrowed details only: a country they already picked stays.
const blank = () => { const country = f.country; fill(null); f.country = country; nextTick(() => panel.value?.querySelector<HTMLInputElement>('[data-autofocus] input, input[data-autofocus]')?.focus()) }
const close = () => { if (!busy.value) open.value = false }

const submit = async () => {
  if (busy.value) return
  reset()
  if (f.name.trim().length < 2) fields.value.display_name = t('auth.onboarding.err.name')
  if (corporate.value && f.legal.trim().length < 2) fields.value.legal_name = t('auth.onboarding.err.legal')
  if (!f.country) fields.value.country = t('auth.onboarding.err.country')
  if (Object.keys(fields.value).length) return
  busy.value = true
  try {
    const res = await auth.createOrganizer({
      account_type: f.type, display_name: f.name.trim(), country: f.country,
      legal_name: corporate.value ? f.legal.trim() : null,
    })
    toast.push(res.message)
    open.value = false
    emit('created', res.data)
  } catch (e) {
    fail(e)
  } finally { busy.value = false }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="pop">
      <div v-if="open" class="fixed inset-0 z-[120] grid place-items-end sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="co-h" aria-describedby="co-sub" @keydown.esc="close">
        <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="close" />
        <div ref="panel" class="pop-panel relative max-h-[92dvh] w-full min-w-0 overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-0 shadow-lift sm:max-h-full sm:max-w-md sm:rounded-panel sm:p-6" tabindex="-1">
          <span class="grid h-11 w-11 place-items-center rounded-full bg-tint text-ink"><Building2 class="h-5 w-5" aria-hidden /></span>
          <h2 id="co-h" class="mt-3 text-balance font-display text-2xl font-semibold leading-tight">{{ t('org.workspace.create.title') }}</h2>
          <p id="co-sub" class="mt-1 text-sm text-mute">{{ t('org.workspace.create.sub') }}</p>
          <form class="mt-5 space-y-4" novalidate @submit.prevent="submit">
            <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
            <div class="grid grid-cols-2 gap-1 rounded-card bg-tint p-1" role="radiogroup" :aria-label="t('auth.onboarding.type.label')">
              <button v-for="o in types" :key="o.id" type="button" role="radio" :aria-checked="f.type === o.id"
                class="flex min-w-0 items-center justify-center gap-2 rounded-ctl px-2 py-2.5 text-sm font-semibold transition-[color,background-color,box-shadow] duration-150"
                :class="f.type === o.id ? 'bg-surface text-ink shadow-sm ring-1 ring-sep' : 'text-mute hover:text-ink'" @click="f.type = o.id">
                <component :is="o.icon" class="h-4 w-4 shrink-0" aria-hidden /><span class="truncate">{{ o.title }}</span>
              </button>
            </div>
            <p v-if="prefilled && source" class="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-card bg-tint px-3.5 py-2.5 text-[0.85rem] text-mute">
              <span class="min-w-0">{{ t('org.workspace.create.prefilled', { name: source.display_name }) }}</span>
              <button type="button" class="font-semibold text-ink underline decoration-line underline-offset-4 transition-colors hover:decoration-ink" @click="blank">{{ t('org.workspace.create.blank') }}</button>
            </p>
            <UiAppField v-model="f.name" :label="corporate ? t('auth.onboarding.details.brand') : t('org.workspace.create.name')" :hint="t('auth.onboarding.details.nameHint')" autocomplete="organization" :maxlength="80" :error="fields.display_name" data-autofocus />
            <UiAppField v-if="corporate" v-model="f.legal" :label="t('auth.onboarding.details.legal')" :hint="t('auth.onboarding.details.legalHint')" :maxlength="160" :error="fields.legal_name" />
            <UiCountrySelect v-model="f.country" supported :label="t('auth.onboarding.details.country')" :placeholder="t('auth.onboarding.details.countryPlaceholder')" :error="fields.country" />
            <p class="-mt-2 text-[0.85rem] text-mute">{{ t('settings.org.organizer.countryFinal') }}</p>
            <p class="text-[0.85rem] text-mute">{{ t('org.workspace.create.note') }}</p>
            <!-- Pinned to the bottom of the sheet on phones, so Create is never below the fold. -->
            <div class="sticky bottom-0 -mx-5 flex gap-2.5 border-t border-sep bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:p-0 sm:pt-1">
              <UiAppButton variant="soft" size="lg" block :disabled="busy" @click="close">{{ t('common.cancel') }}</UiAppButton>
              <UiAppButton type="submit" size="lg" block :disabled="busy">{{ busy ? t('auth.working') : t('org.workspace.create.submit') }}</UiAppButton>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
