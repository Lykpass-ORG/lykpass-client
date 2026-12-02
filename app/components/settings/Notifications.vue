<script setup lang="ts">
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const a = useAccount(props.scope)
const items: Record<AccountScope, { key: string; label: string; hint: string }[]> = {
  org: [{ key: 'sales', label: 'New sales', hint: 'A summary when tickets sell.' }, { key: 'refunds', label: 'Refund requests', hint: 'When a buyer asks for a refund.' }, { key: 'lowStock', label: 'Nearly sold out', hint: 'When a tier is almost gone.' }, { key: 'stream', label: 'Stream problems', hint: 'If Lykluk is unavailable before a live event.' }, { key: 'marketing', label: 'Tips and product news', hint: 'Occasional. Never required.' }],
  attendee: [{ key: 'tickets', label: 'Tickets and receipts', hint: 'Required for your orders, so it stays on.' }, { key: 'reminders', label: 'Event reminders', hint: 'Timing is chosen for the event, within your frequency cap.' }, { key: 'live', label: '"We\'re live" alerts', hint: 'For online events you have a ticket to.' }, { key: 'news', label: 'Picks and news', hint: 'Only if you turned on personalization.' }],
}
const locked = (k: string) => props.scope === 'attendee' && k === 'tickets'
const toggle = (k: string) => { if (!locked(k)) a.value.notif[k] = !a.value.notif[k] }
</script>

<template>
  <ul class="divide-y divide-sep overflow-hidden rounded-[20px] bg-grp">
    <li v-for="i in items[scope]" :key="i.key" class="flex items-center justify-between gap-4 px-4 py-3.5"><div class="min-w-0"><p class="font-semibold">{{ i.label }}</p><p class="text-sm text-mute">{{ i.hint }}</p></div>
      <button type="button" role="switch" :aria-checked="a.notif[i.key] || locked(i.key)" :aria-label="i.label" :disabled="locked(i.key)" class="relative h-8 w-[3.25rem] shrink-0 rounded-full transition-colors duration-300 disabled:opacity-60" :class="a.notif[i.key] || locked(i.key) ? 'bg-ok' : 'bg-line'" @click="toggle(i.key)"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ease-expo" :class="a.notif[i.key] || locked(i.key) ? 'translate-x-5' : ''" /></button></li>
  </ul>
</template>
