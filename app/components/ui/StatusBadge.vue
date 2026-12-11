<script setup lang="ts">
import type { EventStatus } from '~/types'
const props = defineProps<{ status: EventStatus }>()
const cls: Record<EventStatus, string> = {
  draft: 'bg-grp text-mute ring-1 ring-sep',
  scheduled: 'bg-tint text-ink-2',
  'starting-soon': 'bg-warn-tint text-warn',
  live: 'bg-brand text-on-brand',
  ended: 'bg-line text-mute',
  replay: 'bg-ok-tint text-ok',
  cancelled: 'bg-bad-tint text-bad',
}
const s = computed(() => ({ label: statusLabel(props.status), cls: cls[props.status] }))
</script>

<template>
  <span class="inline-flex items-center gap-1.5 rounded-tag px-2 py-1 text-xs font-medium" :class="s.cls">
    <span v-if="status === 'live'" class="live-dot h-1.5 w-1.5 rounded-full bg-on-brand" />
    {{ s.label }}
  </span>
</template>
