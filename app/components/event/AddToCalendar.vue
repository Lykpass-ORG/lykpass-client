<script setup lang="ts">
import { CalendarPlus, Download } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
// Google Calendar opens with the event filled in; the .ics file is for Apple Calendar, Outlook and the rest.
const props = defineProps<{ event: LykEvent; url: string }>()
const { t } = useI18n()
const google = computed(() => googleCalendarUrl(props.event, props.url))
const download = () => {
  const href = URL.createObjectURL(new Blob([eventIcs(props.event, props.url)], { type: 'text/calendar;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href, download: `${props.event.slug}.ics` })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
const link = 'inline-flex items-center gap-1.5 font-medium text-brand-ink underline-offset-4 hover:underline'
</script>

<template>
  <p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
    <span class="sr-only">{{ t('event.calendar.add') }}</span>
    <a :href="google" target="_blank" rel="noopener noreferrer" :class="link"><CalendarPlus class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('event.calendar.google') }}</a>
    <button type="button" :class="link" @click="download"><Download class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('event.calendar.ics') }}</button>
  </p>
</template>
