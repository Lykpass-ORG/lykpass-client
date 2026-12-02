<script setup lang="ts">
import type { EventStatus } from '~/types'
const props = defineProps<{ status: EventStatus }>()
const map: Record<EventStatus, { label: string; cls: string }> = {
  scheduled: { label: 'Scheduled', cls: 'bg-tint text-brand-ink' },
  'starting-soon': { label: 'Starting soon', cls: 'bg-warn-tint text-warn' },
  live: { label: 'Live now', cls: 'bg-brand text-on-brand' },
  ended: { label: 'Ended', cls: 'bg-line text-mute' },
  replay: { label: 'Replay available', cls: 'bg-ok-tint text-ok' },
  cancelled: { label: 'Cancelled', cls: 'bg-bad-tint text-bad' },
}
const s = computed(() => map[props.status])
</script>

<template>
  <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" :class="s.cls">
    <span v-if="status === 'live'" class="live-dot h-1.5 w-1.5 rounded-full bg-on-brand" />
    {{ s.label }}
  </span>
</template>
