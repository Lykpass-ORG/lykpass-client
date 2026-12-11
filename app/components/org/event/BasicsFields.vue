<script setup lang="ts">
import type { EventForm } from '~/utils/eventForm'
import { Lock } from 'lucide-vue-next'
import { categories } from '~/data/events'
import type { Category } from '~/types'
/**
 * The basics of an event: what it is called, what kind it is, and whether people come to a place, watch
 * online, or both. Shared by the create wizard and the manage page. `errors` are messages by the API's
 * name for the field (the API's own, or ours before it is asked).
 */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string>; /** Why the format can't change any more (tickets are sold), or ''. */ formatLocked?: string }>()
const { t } = useI18n()
const id = useId()
const categoryOptions = computed(() => categories.map((c) => ({ value: c as Category, label: categoryLabel(c) })).sort((a, b) => (a.value === 'Other' ? 1 : b.value === 'Other' ? -1 : a.label.localeCompare(b.label))))
const formatOptions = computed(() => (['in-person', 'online', 'hybrid'] as const).map((v) => ({ v, label: formatLabel(v), hint: t(`orgEvents.form.formatHint.${v === 'in-person' ? 'inPerson' : v}`) })))
const err = (field: string) => props.errors?.[field] ?? ''
</script>

<template>
  <div class="space-y-6">
    <div>
      <div class="flex items-baseline justify-between gap-3"><label :for="`${id}-t`" class="text-sm font-medium">{{ t('builder.fields.title') }}</label><span class="tabular shrink-0 text-xs text-mute" aria-hidden="true">{{ f.title.length }}/{{ EVENT_LIMITS.title }}</span></div>
      <input :id="`${id}-t`" v-model="f.title" :maxlength="EVENT_LIMITS.title" autocomplete="off" :aria-invalid="err('title') ? 'true' : undefined" :aria-describedby="`${id}-th`" :class="[fieldCls, err('title') ? 'border-bad' : '']" :placeholder="t('builder.preview.titlePlaceholder')">
      <p v-if="err('title')" :id="`${id}-th`" class="mt-1 text-sm text-bad" role="alert">{{ err('title') }}</p>
      <p v-else :id="`${id}-th`" class="mt-1 text-xs text-mute">{{ t('orgEvents.form.titleHelp') }}</p>
    </div>
    <div class="min-w-0 sm:max-w-sm">
      <UiFieldLabel :for="`${id}-c`" :label="t('builder.fields.category')" :hint="t('orgEvents.hints.category')" />
      <UiAppSelect :id="`${id}-c`" v-model="f.category" :options="categoryOptions" :label="t('builder.fields.category')" class="mt-1.5" />
    </div>
    <fieldset :disabled="!!formatLocked" class="min-w-0">
      <legend class="flex items-center gap-1.5 text-sm font-medium">{{ t('builder.fields.format') }}<UiHint :text="t('orgEvents.hints.format')" :label="t('builder.fields.format')" /></legend>
      <div class="mt-2 grid gap-2 sm:grid-cols-3">
        <label v-for="o in formatOptions" :key="o.v" class="flex min-w-0 cursor-pointer flex-col rounded-card border border-line px-4 py-3 transition-colors duration-150 has-[:checked]:border-pick has-[:checked]:bg-pick has-[:checked]:text-on-pick has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand">
          <input v-model="f.format" type="radio" :name="`${id}-fmt`" :value="o.v" class="sr-only">
          <span class="text-sm font-semibold [overflow-wrap:anywhere]">{{ o.label }}</span><span class="text-xs opacity-75 [overflow-wrap:anywhere]">{{ o.hint }}</span>
        </label>
      </div>
      <p v-if="formatLocked" class="mt-2 flex items-start gap-1.5 text-xs text-mute"><Lock class="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{{ formatLocked }}</p>
    </fieldset>
  </div>
</template>
