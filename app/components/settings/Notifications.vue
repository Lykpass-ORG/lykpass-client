<script setup lang="ts">
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const a = useAccount(props.scope)
const { t } = useI18n()
const keys: Record<AccountScope, string[]> = {
  org: ['sales', 'refunds', 'lowStock', 'stream', 'marketing'],
  attendee: ['tickets', 'reminders', 'live', 'news'],
}
const items = computed(() => keys[props.scope].map((key) => ({ key, label: t(`settings.notif.${props.scope}.${key}.label`), hint: t(`settings.notif.${props.scope}.${key}.hint`) })))
const locked = (k: string) => props.scope === 'attendee' && k === 'tickets'
const toggle = (k: string) => { if (!locked(k)) a.value.notif[k] = !a.value.notif[k] }
</script>

<template>
  <div>
  <ul class="divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
    <li v-for="i in items" :key="i.key" class="flex items-center justify-between gap-4 px-4 py-3.5"><div class="min-w-0"><p class="font-semibold">{{ i.label }}</p><p class="text-sm text-mute">{{ i.hint }}</p></div>
      <button type="button" role="switch" :aria-checked="a.notif[i.key] || locked(i.key)" :aria-label="i.label" :disabled="locked(i.key)" class="relative h-8 w-[3.25rem] shrink-0 rounded-full transition-colors duration-300 before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] disabled:opacity-60" :class="a.notif[i.key] || locked(i.key) ? 'bg-ok' : 'bg-line'" @click="toggle(i.key)"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ease-expo" :class="a.notif[i.key] || locked(i.key) ? 'translate-x-5' : ''" /></button></li>
  </ul>
  <SettingsOrganizerEmails v-if="scope === 'attendee'" />
  </div>
</template>
