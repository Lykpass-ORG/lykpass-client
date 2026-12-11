<script setup lang="ts">
import type { EventForm } from '~/utils/eventForm'
/** How the event is told: the line under its title, the full description, and the tags people find it by. */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string> }>()
const { t } = useI18n()
const id = useId()
const err = (field: string) => props.errors?.[field] ?? ''
</script>

<template>
  <div class="space-y-6">
    <div>
      <div class="flex items-center justify-between gap-3"><UiFieldLabel :for="`${id}-s`" :label="t('builder.fields.summary')" :hint="t('orgEvents.hints.summary')" /><span class="tabular shrink-0 text-xs text-mute" aria-hidden="true">{{ f.summary.length }}/{{ EVENT_LIMITS.summary }}</span></div>
      <input :id="`${id}-s`" v-model="f.summary" :maxlength="EVENT_LIMITS.summary" autocomplete="off" :class="[fieldCls, err('summary') ? 'border-bad' : '']" :aria-invalid="err('summary') ? 'true' : undefined" :aria-describedby="`${id}-sh`">
      <p :id="`${id}-sh`" class="mt-1 text-xs" :class="err('summary') ? 'text-bad' : 'text-mute'">{{ err('summary') || t('orgEvents.form.summaryHelp') }}</p>
    </div>
    <div>
      <label :for="`${id}-d`" class="text-sm font-medium">{{ t('builder.fields.description') }}</label>
      <textarea :id="`${id}-d`" v-model="f.description" rows="7" :maxlength="EVENT_LIMITS.description" :class="[fieldCls, err('description') ? 'border-bad' : '']" :aria-invalid="err('description') ? 'true' : undefined" :aria-describedby="`${id}-dh`" />
      <p :id="`${id}-dh`" class="mt-1 text-xs" :class="err('description') ? 'text-bad' : 'text-mute'">{{ err('description') || t('orgEvents.form.descriptionHelp') }}</p>
    </div>
    <OrgEventChipsInput :id="`${id}-g`" v-model="f.tags" :label="t('builder.fields.tags')" :tip="t('orgEvents.hints.tags')" :max="EVENT_LIMITS.tags" :max-length="EVENT_LIMITS.tag" :clean="cleanTags" :placeholder="t('orgEvents.form.tagsPlaceholder')" :help="t('orgEvents.form.tagsHelp')" />
  </div>
</template>
