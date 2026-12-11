<script setup lang="ts">
import type { EventForm } from '~/utils/eventForm'
import { Lock } from 'lucide-vue-next'
import { categories } from '~/data/events'
import type { Category } from '~/types'
/**
 * What the event is and where: title, summary, description, category, tags, format, venue. Shared by
 * the create wizard and the manage page. `errors` are the API's own messages, by field name.
 */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string>; /** Why the format can't change any more (tickets are sold), or ''. */ formatLocked?: string }>()
const { t } = useI18n()
const id = useId()
const categoryOptions = computed(() => categories.map((c) => ({ value: c as Category, label: categoryLabel(c) })).sort((a, b) => (a.value === 'Other' ? 1 : b.value === 'Other' ? -1 : a.label.localeCompare(b.label))))
const formatOptions = computed(() => (['in-person', 'online', 'hybrid'] as const).map((v) => ({ v, label: formatLabel(v), hint: t(`orgEvents.form.formatHint.${v === 'in-person' ? 'inPerson' : v}`) })))
const err = (field: string) => props.errors?.[field] ?? ''
// A place picked from the suggestions fills the rest of "where"; each box stays editable afterwards.
function onPlace(p: { venue: string; address: string; city: string }) {
  f.value.venue = p.venue.slice(0, EVENT_LIMITS.venue)
  if (p.address) f.value.address = p.address.slice(0, EVENT_LIMITS.address)
  if (p.city) f.value.city = p.city.slice(0, EVENT_LIMITS.short)
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <label :for="`${id}-t`" class="text-sm font-medium">{{ t('builder.fields.title') }}</label>
      <input :id="`${id}-t`" v-model="f.title" :maxlength="EVENT_LIMITS.title" autocomplete="off" :aria-invalid="err('title') ? 'true' : undefined" :class="[fieldCls, err('title') ? 'border-bad' : '']" :placeholder="t('builder.preview.titlePlaceholder')">
      <p v-if="err('title')" class="mt-1 text-sm text-bad" role="alert">{{ err('title') }}</p>
    </div>
    <div>
      <div class="flex items-baseline justify-between gap-3"><label :for="`${id}-s`" class="text-sm font-medium">{{ t('builder.fields.summary') }}</label><span class="tabular shrink-0 text-xs text-mute" aria-hidden="true">{{ f.summary.length }}/{{ EVENT_LIMITS.summary }}</span></div>
      <input :id="`${id}-s`" v-model="f.summary" :maxlength="EVENT_LIMITS.summary" autocomplete="off" :class="fieldCls" :aria-describedby="`${id}-sh`">
      <p :id="`${id}-sh`" class="mt-1 text-xs text-mute">{{ err('summary') || t('orgEvents.form.summaryHelp') }}</p>
    </div>
    <div>
      <label :for="`${id}-d`" class="text-sm font-medium">{{ t('builder.fields.description') }}</label>
      <textarea :id="`${id}-d`" v-model="f.description" rows="7" :maxlength="EVENT_LIMITS.description" :class="fieldCls" :aria-describedby="`${id}-dh`" />
      <p :id="`${id}-dh`" class="mt-1 text-xs text-mute">{{ err('description') || t('orgEvents.form.descriptionHelp') }}</p>
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      <div class="min-w-0"><label :for="`${id}-c`" class="text-sm font-medium">{{ t('builder.fields.category') }}</label><UiAppSelect :id="`${id}-c`" v-model="f.category" :options="categoryOptions" :label="t('builder.fields.category')" class="mt-1.5" /></div>
      <div class="min-w-0"><label :for="`${id}-a`" class="text-sm font-medium">{{ t('builder.fields.ageGuidance') }}</label><input :id="`${id}-a`" v-model="f.ageGuidance" :maxlength="EVENT_LIMITS.age" :class="fieldCls"></div>
    </div>
    <OrgEventChipsInput :id="`${id}-g`" v-model="f.tags" :label="t('builder.fields.tags')" :max="EVENT_LIMITS.tags" :max-length="EVENT_LIMITS.tag" :clean="cleanTags" :placeholder="t('orgEvents.form.tagsPlaceholder')" :help="t('orgEvents.form.tagsHelp')" />

    <fieldset :disabled="!!formatLocked" class="min-w-0">
      <legend class="text-sm font-semibold">{{ t('builder.fields.format') }}</legend>
      <div class="mt-2 grid gap-2 sm:grid-cols-3">
        <label v-for="o in formatOptions" :key="o.v" class="flex min-w-0 cursor-pointer flex-col rounded-card border border-line px-4 py-3 has-[:checked]:border-pick has-[:checked]:bg-pick has-[:checked]:text-on-pick has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
          <input v-model="f.format" type="radio" :name="`${id}-fmt`" :value="o.v" class="sr-only">
          <span class="text-sm font-semibold">{{ o.label }}</span><span class="text-xs opacity-75">{{ o.hint }}</span>
        </label>
      </div>
      <p v-if="formatLocked" class="mt-2 flex items-start gap-1.5 text-xs text-mute"><Lock class="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{{ formatLocked }}</p>
    </fieldset>

    <div v-if="f.format !== 'online'" class="grid gap-4 sm:grid-cols-2">
      <div class="min-w-0"><label :for="`${id}-v`" class="text-sm font-medium">{{ t('builder.fields.venue') }}</label><OrgEventVenueInput :id="`${id}-v`" v-model="f.venue" :maxlength="EVENT_LIMITS.venue" :input-class="fieldCls" @pick="onPlace" /><p v-if="err('venue')" class="mt-1 text-sm text-bad" role="alert">{{ err('venue') }}</p></div>
      <div class="min-w-0"><label :for="`${id}-ci`" class="text-sm font-medium">{{ t('builder.fields.city') }}</label><input :id="`${id}-ci`" v-model="f.city" :maxlength="EVENT_LIMITS.short" :class="fieldCls"><p v-if="err('city')" class="mt-1 text-sm text-bad" role="alert">{{ err('city') }}</p></div>
      <div class="min-w-0 sm:col-span-2"><label :for="`${id}-ad`" class="text-sm font-medium">{{ t('builder.fields.address') }}</label><input :id="`${id}-ad`" v-model="f.address" :maxlength="EVENT_LIMITS.address" :class="fieldCls"></div>
      <label class="flex items-start gap-3 text-sm sm:col-span-2"><input v-model="f.parking" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"><span>{{ t('orgEvents.form.parking') }}</span></label>
    </div>
    <div>
      <label :for="`${id}-r`" class="text-sm font-medium">{{ t('builder.fields.refund') }}</label>
      <input :id="`${id}-r`" v-model="f.refund" :maxlength="EVENT_LIMITS.refund" :class="fieldCls">
      <slot name="refund-note" />
    </div>
  </div>
</template>
