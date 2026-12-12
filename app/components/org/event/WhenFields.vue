<script setup lang="ts">
import { Globe } from 'lucide-vue-next'
import type { EventForm } from '~/utils/eventForm'
/**
 * When it happens: start and end, as dates and clock times in the event's own time zone (the API gets
 * instants; see formTimes). An end time at or before the start on the same day means "the next day".
 * The zone is the place's (useEventZone): nothing to choose where the country has one time.
 */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string>; /** Don't offer days before today (a new event). */ future?: boolean }>()
const { t, locale } = useI18n()
const id = useId()
const times = computed(() => formTimes(f.value))
const min = computed(() => (props.future ? todayIn(f.value.timezone) : undefined))
// The end can't be before the start: follow the start date until an end date of its own is chosen.
watch(() => f.value.date, (date, was) => { if (date && (!f.value.endDate || f.value.endDate < date || f.value.endDate === was)) f.value.endDate = date })
const preview = computed(() => {
  const { start, end } = times.value
  return start && end && end > start ? fmtEventWhen({ startsAt: start.toISOString(), endsAt: end.toISOString(), timezone: f.value.timezone }, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ''
})
const { countries } = useCountries()
const zones = computed(() => (f.value.format === 'online' ? [] : countries.value?.find((c) => c.code === f.value.country)?.timezones ?? []))
/** The one time the whole country keeps, written out; '' when there is something to choose. */
const settled = computed(() => {
  if (zones.value.length !== 1 || !sameClock(zones.value[0]!, f.value.timezone)) return ''
  const country = new Intl.DisplayNames([locale.value], { type: 'region' }).of(f.value.country) ?? f.value.country
  return t('orgEvents.form.zoneSettled', { country, zone: zoneFullLabel(f.value.timezone, times.value.start ?? Date.now()) })
})
const err = computed(() => props.errors?.starts_at || props.errors?.ends_at || props.errors?.timezone || '')
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="sr-only">{{ t('orgEvents.form.when') }}</legend>
    <div class="mt-2 grid gap-4 sm:grid-cols-2">
      <div class="min-w-0"><label :for="`${id}-d`" class="text-sm font-medium">{{ t('orgEvents.form.startDate') }}</label><UiAppDatePicker :id="`${id}-d`" v-model="f.date" :min="min" :label="t('orgEvents.form.startDate')" :placeholder="t('ui.datePicker.choose')" class="mt-1.5" /></div>
      <div class="min-w-0"><label :for="`${id}-s`" class="text-sm font-medium">{{ t('builder.fields.starts') }}</label><UiAppTimePicker :id="`${id}-s`" v-model="f.start" :label="t('builder.fields.startLabel')" class="mt-1.5" /></div>
      <div class="min-w-0"><UiFieldLabel :for="`${id}-ed`" :label="t('orgEvents.form.endDate')" :hint="t('orgEvents.hints.endDate')" /><UiAppDatePicker :id="`${id}-ed`" v-model="f.endDate" :min="f.date || min" :label="t('orgEvents.form.endDate')" :placeholder="t('ui.datePicker.choose')" class="mt-1.5" /></div>
      <div class="min-w-0"><label :for="`${id}-e`" class="text-sm font-medium">{{ t('builder.fields.ends') }}</label><UiAppTimePicker :id="`${id}-e`" v-model="f.end" :label="t('builder.fields.endLabel')" class="mt-1.5" /></div>
      <p v-if="settled" class="flex items-start gap-2 text-sm text-ink-2 sm:col-span-2"><Globe class="mt-0.5 h-4 w-4 shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><span class="min-w-0">{{ settled }}</span></p>
      <OrgEventTimezoneSelect v-else :id="`${id}-z`" v-model="f.timezone" :zones="zones" :label="t('orgEvents.form.zone')" :tip="t('orgEvents.hints.zone')" :date="f.date" class="sm:col-span-2" />
    </div>
    <p v-if="err" class="mt-2 text-sm text-bad" role="alert">{{ err }}</p>
    <p class="mt-2 text-xs text-mute" aria-live="polite">
      <template v-if="preview"><span class="font-medium text-ink">{{ preview }}</span>{{ ' ' }}</template>
      <span v-if="times.overnight" class="font-semibold text-brand-ink">{{ t('builder.fields.overnight') }}{{ ' ' }}</span>{{ t('orgEvents.form.zoneNote') }}
    </p>
    <slot />
  </fieldset>
</template>
