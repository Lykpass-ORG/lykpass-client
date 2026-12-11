<script setup lang="ts">
import { EyeOff } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
import type { OrgEventState } from '~/composables/useEventActions'
/** Where one of the organizer's events stands (Draft, On sale, Sales paused, Sold out, Ended, Cancelled), plus "Unlisted" when it is. */
const props = defineProps<{ event: LykEvent }>()
const { t } = useI18n()
const state = computed(() => orgEventState(props.event))
const cls: Record<OrgEventState, string> = {
  draft: 'bg-grp text-mute ring-1 ring-sep',
  cancelled: 'bg-bad-tint text-bad',
  ended: 'bg-line text-mute',
  paused: 'bg-warn-tint text-warn',
  soldOut: 'bg-night text-white',
  onSale: 'bg-ok-tint text-ok',
}
</script>

<template>
  <span class="inline-flex min-w-0 flex-wrap items-center gap-1.5">
    <span class="inline-flex items-center rounded-tag px-2 py-1 text-xs font-medium" :class="cls[state]">{{ t(`orgEvents.state.${state}`) }}</span>
    <span v-if="event.visibility === 'unlisted'" class="inline-flex items-center gap-1 rounded-tag bg-tint px-2 py-1 text-xs font-medium text-ink-2" :title="t('orgEvents.state.unlistedHint')"><EyeOff class="h-3 w-3 shrink-0" aria-hidden />{{ t('orgEvents.state.unlisted') }}</span>
  </span>
</template>
