<script setup lang="ts">
import type { EventForm } from '~/utils/eventForm'
import { EyeOff, Globe } from 'lucide-vue-next'
/** Who can find the event (in the catalogue, or only by its link) and what that link is. */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ /** The API's answer when the link is in use (EVENT_SLUG_TAKEN), or a field error. */ slugError?: string; /** The link is already out there: changing it breaks the old one. */ published?: boolean }>()
const { t } = useI18n()
const id = useId()
const localePath = useLocalePath()
const base = computed(() => `${import.meta.client ? window.location.host : 'app.lykpass.com'}${localePath('/events')}/`)
const auto = computed(() => slugify(f.value.title))
const shown = computed(() => f.value.slug.trim() || auto.value)
const problem = computed(() => props.slugError || (slugProblem(f.value.slug) ? t(slugProblem(f.value.slug)) : ''))
// Keep what is typed a valid address as it is typed: lower case, hyphens for anything else.
const onInput = (e: Event) => {
  const el = e.target as HTMLInputElement
  const next = el.value.normalize('NFKD').replace(/[^\x00-\x7F]/g, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, EVENT_LIMITS.slug)
  f.value.slug = next
  if (el.value !== next) el.value = next
}
const options = computed(() => ([
  { v: 'public', icon: Globe, label: t('orgEvents.form.visibility.public'), hint: t('orgEvents.form.visibility.publicHint') },
  { v: 'unlisted', icon: EyeOff, label: t('orgEvents.form.visibility.unlisted'), hint: t('orgEvents.form.visibility.unlistedHint') },
] as const))
</script>

<template>
  <div class="space-y-6">
    <fieldset class="min-w-0">
      <legend class="flex items-center gap-1.5 text-sm font-medium">{{ t('orgEvents.form.visibility.title') }}<UiHint :text="t('orgEvents.hints.visibility')" :label="t('orgEvents.form.visibility.title')" /></legend>
      <div class="mt-2 grid gap-2 sm:grid-cols-2">
        <label v-for="o in options" :key="o.v" class="flex min-w-0 cursor-pointer gap-3 rounded-card border border-line p-4 has-[:checked]:border-ink has-[:checked]:bg-tint">
          <input v-model="f.visibility" type="radio" :name="`${id}-vis`" :value="o.v" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]">
          <span class="min-w-0"><span class="flex items-center gap-1.5 font-semibold"><component :is="o.icon" class="h-4 w-4 shrink-0" aria-hidden />{{ o.label }}</span><span class="mt-0.5 block text-sm text-mute">{{ o.hint }}</span></span>
        </label>
      </div>
    </fieldset>
    <div class="min-w-0">
      <UiFieldLabel :for="`${id}-slug`" :label="t('orgEvents.form.link')" :hint="t('orgEvents.hints.link')" />
      <div class="mt-1.5 flex min-w-0 flex-col rounded-card border bg-paper field-draw sm:flex-row sm:items-center" :class="problem ? 'border-bad' : 'border-line'">
        <span class="min-w-0 max-w-full truncate px-4 pt-2.5 text-sm text-mute sm:shrink-0 sm:pb-2.5 sm:pr-0 sm:pt-2.5" aria-hidden="true">{{ base }}</span>
        <input :id="`${id}-slug`" :value="f.slug" type="text" inputmode="url" autocomplete="off" autocapitalize="off" :spellcheck="false" :maxlength="EVENT_LIMITS.slug" :placeholder="auto || t('orgEvents.form.linkPlaceholder')"
          :aria-invalid="problem ? 'true' : undefined" :aria-describedby="`${id}-slug-h`" class="field-bare min-w-0 flex-1 bg-transparent px-4 pb-2.5 pt-0.5 font-medium placeholder:font-normal placeholder:text-mute/70 sm:py-3 sm:pl-0.5" @input="onInput">
      </div>
      <p v-if="problem" :id="`${id}-slug-h`" class="mt-1 text-sm text-bad" role="alert">{{ problem }}</p>
      <p v-else :id="`${id}-slug-h`" class="mt-1 text-xs text-mute [overflow-wrap:anywhere]">
        <template v-if="shown">{{ t('orgEvents.form.linkPreview') }} <span class="font-medium text-ink">{{ base }}{{ shown }}</span>. </template>{{ t(published ? 'orgEvents.form.linkChangeNote' : f.slug.trim() ? 'orgEvents.form.linkHelp' : 'orgEvents.form.linkAuto') }}
      </p>
    </div>
  </div>
</template>
