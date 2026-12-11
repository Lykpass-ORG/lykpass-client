<script setup lang="ts">
import type { EventForm } from '~/utils/eventForm'
/** Good to know before buying: who it is for, what happens to the money if plans change, and parking. */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string> }>()
const { t } = useI18n()
const id = useId()
const err = (field: string) => props.errors?.[field] ?? ''
</script>

<template>
  <div class="space-y-6">
    <div class="min-w-0">
      <UiFieldLabel :for="`${id}-a`" :label="t('builder.fields.ageGuidance')" :hint="t('orgEvents.hints.age')" />
      <input :id="`${id}-a`" v-model="f.ageGuidance" :maxlength="EVENT_LIMITS.age" :class="[fieldCls, err('age_guidance') ? 'border-bad' : '']" :placeholder="t('builder.defaults.ageAll')">
      <p v-if="err('age_guidance')" class="mt-1 text-sm text-bad" role="alert">{{ err('age_guidance') }}</p>
    </div>
    <div class="min-w-0">
      <UiFieldLabel :for="`${id}-r`" :label="t('builder.fields.refund')" :hint="t('orgEvents.hints.refund')" />
      <input :id="`${id}-r`" v-model="f.refund" :maxlength="EVENT_LIMITS.refund" :class="[fieldCls, err('refund_policy') ? 'border-bad' : '']" :placeholder="t('builder.defaults.refund')">
      <p v-if="err('refund_policy')" class="mt-1 text-sm text-bad" role="alert">{{ err('refund_policy') }}</p>
      <slot name="refund-note" />
    </div>
    <label v-if="f.format !== 'online'" class="flex cursor-pointer items-start gap-3 text-sm"><input v-model="f.parking" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"><span class="min-w-0">{{ t('orgEvents.form.parking') }}</span></label>
  </div>
</template>
