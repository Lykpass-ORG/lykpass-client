<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next'
import type { EventForm } from '~/utils/eventForm'
/**
 * The optional parts of an event page: who is on (each with a picture, if wanted), what happens when,
 * and the questions people ask. Folded away until wanted. `errors` are messages by the API's name for
 * the list (`lineup`, `agenda`, `faqs`), shown under its section so they are seen even when it is folded.
 */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string>; disabled?: boolean }>()
const err = (field: string) => props.errors?.[field] ?? ''
const { t } = useI18n()
const id = useId()
const count = (n: number) => (n ? t('orgEvents.extras.count', { n }, n) : t('orgEvents.extras.optional'))
const addAgenda = () => f.value.agenda.push({ time: f.value.agenda.at(-1)?.time ?? f.value.start, title: '', description: '' })
const addFaq = () => f.value.faqs.push({ question: '', answer: '' })
const removeBtn = 'grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-bad-tint hover:text-bad'
</script>

<template>
  <div class="space-y-3">
    <UiCollapse id="event-lineup" :title="t('orgEvents.extras.lineup.title')" :hint="count(f.lineup.length)" :default-open="false">
      <p class="text-sm text-mute">{{ t('orgEvents.extras.lineup.intro') }} {{ t('orgEvents.extras.lineup.photoIntro') }}</p>
      <OrgEventLineupEditor v-model="f.lineup" :disabled="disabled" class="mt-3" />
    </UiCollapse>
    <p v-if="err('lineup')" class="!mt-1.5 text-sm text-bad" role="alert">{{ err('lineup') }}</p>

    <UiCollapse id="event-agenda" :title="t('orgEvents.extras.agenda.title')" :hint="count(f.agenda.length)" :default-open="false">
      <p class="text-sm text-mute">{{ t('orgEvents.extras.agenda.intro') }}</p>
      <ul class="mt-3 space-y-4">
        <li v-for="(a, i) in f.agenda" :key="i" class="flex min-w-0 items-start gap-2">
          <div class="grid min-w-0 flex-1 gap-2 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
            <div class="min-w-0"><label :for="`${id}-at-${i}`" class="text-xs font-medium text-mute">{{ t('orgEvents.extras.agenda.time') }}</label><UiAppTimePicker :id="`${id}-at-${i}`" v-model="a.time" :label="t('orgEvents.extras.agenda.time')" class="mt-1" /></div>
            <div class="min-w-0"><label :for="`${id}-an-${i}`" class="text-xs font-medium text-mute">{{ t('orgEvents.extras.agenda.what') }}</label><input :id="`${id}-an-${i}`" v-model="a.title" :maxlength="EVENT_LIMITS.agendaTitle" :class="[fieldSmCls, '!py-3']" :placeholder="t('orgEvents.extras.agenda.whatPh')"></div>
            <div class="min-w-0 sm:col-span-2"><label :for="`${id}-ad-${i}`" class="sr-only">{{ t('orgEvents.extras.agenda.note') }}</label><input :id="`${id}-ad-${i}`" v-model="a.description" :maxlength="EVENT_LIMITS.agendaText" :class="[fieldSmCls, '!mt-0']" :placeholder="t('orgEvents.extras.agenda.note')"></div>
          </div>
          <button type="button" :class="[removeBtn, 'mt-5']" :aria-label="t('orgEvents.extras.remove', { what: a.title || t('orgEvents.extras.agenda.one') })" @click="f.agenda.splice(i, 1)"><Trash2 class="h-4 w-4" aria-hidden /></button>
        </li>
      </ul>
      <UiAppButton variant="soft" class="mt-3" :disabled="f.agenda.length >= EVENT_LIMITS.agenda" @click="addAgenda"><Plus class="h-4 w-4" aria-hidden />{{ t('orgEvents.extras.agenda.add') }}</UiAppButton>
    </UiCollapse>
    <p v-if="err('agenda')" class="!mt-1.5 text-sm text-bad" role="alert">{{ err('agenda') }}</p>

    <UiCollapse id="event-faqs" :title="t('orgEvents.extras.faqs.title')" :hint="count(f.faqs.length)" :default-open="false">
      <p class="text-sm text-mute">{{ t('orgEvents.extras.faqs.intro') }}</p>
      <ul class="mt-3 space-y-4">
        <li v-for="(q, i) in f.faqs" :key="i" class="flex min-w-0 items-start gap-2">
          <div class="min-w-0 flex-1 space-y-2">
            <div><label :for="`${id}-fq-${i}`" class="text-xs font-medium text-mute">{{ t('orgEvents.extras.faqs.question') }}</label><input :id="`${id}-fq-${i}`" v-model="q.question" :maxlength="EVENT_LIMITS.question" :class="fieldSmCls" :placeholder="t('orgEvents.extras.faqs.questionPh')"></div>
            <div><label :for="`${id}-fa-${i}`" class="text-xs font-medium text-mute">{{ t('orgEvents.extras.faqs.answer') }}</label><textarea :id="`${id}-fa-${i}`" v-model="q.answer" rows="2" :maxlength="EVENT_LIMITS.answer" :class="fieldSmCls" /></div>
          </div>
          <button type="button" :class="[removeBtn, 'mt-5']" :aria-label="t('orgEvents.extras.remove', { what: q.question || t('orgEvents.extras.faqs.one') })" @click="f.faqs.splice(i, 1)"><Trash2 class="h-4 w-4" aria-hidden /></button>
        </li>
      </ul>
      <UiAppButton variant="soft" class="mt-3" :disabled="f.faqs.length >= EVENT_LIMITS.faqs" @click="addFaq"><Plus class="h-4 w-4" aria-hidden />{{ t('orgEvents.extras.faqs.add') }}</UiAppButton>
    </UiCollapse>
    <p v-if="err('faqs')" class="!mt-1.5 text-sm text-bad" role="alert">{{ err('faqs') }}</p>
  </div>
</template>
