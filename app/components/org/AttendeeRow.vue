<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import type { AttendeeRow } from '~/composables/useAttendees'
defineProps<{ r: AttendeeRow; checked: boolean; locked?: boolean }>()
defineEmits<{ toggle: []; remove: [] }>()
const { t } = useI18n()
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
</script>

<template>
  <div class="flex items-center gap-2.5 px-4 py-3 sm:gap-3.5 sm:px-5">
    <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold max-[359px]:hidden" :class="r.source === 'guestlist' ? 'bg-ok-tint text-ok' : 'bg-tint text-brand-ink'" aria-hidden="true">{{ initials(r.name) }}</span>
    <div class="min-w-0 flex-1">
      <p class="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold"><span class="min-w-0 truncate">{{ r.name }}</span>
        <span class="rounded-tag bg-tint px-2 py-0.5 text-[0.7rem] font-semibold text-ink-2">{{ r.tierName }}</span>
        <span v-if="r.source === 'sample'" class="rounded-tag px-2 py-0.5 text-[0.7rem] text-mute ring-1 ring-line">{{ t('org.attendees.sample') }}</span>
        <span v-if="r.status !== 'valid'" class="rounded-tag bg-warn-tint px-2 py-0.5 text-[0.7rem] font-semibold text-warn">{{ r.status === 'refunded' ? t('org.attendees.refunded') : t('org.attendees.refundRequested') }}</span></p>
      <p class="truncate text-sm text-mute">{{ r.email }} · {{ r.code }}<template v-if="r.note"> · {{ r.note }}</template></p>
    </div>
    <button v-if="r.source === 'guestlist' && !locked" type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-bad-tint hover:text-bad active:bg-bad-tint sm:h-9 sm:w-9" :aria-label="t('org.attendees.removeGuest', { name: r.name })" @click="$emit('remove')"><Trash2 class="h-4 w-4" aria-hidden /></button>
    <button type="button" role="switch" :aria-checked="checked" :disabled="locked || r.status !== 'valid'" :aria-label="t('org.attendees.checkedInSwitch', { name: r.name })" class="relative h-8 w-[3.25rem] shrink-0 rounded-full transition-colors duration-300 before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] disabled:cursor-not-allowed disabled:opacity-50" :class="checked ? 'bg-ok' : 'bg-line'" @click="$emit('toggle')">
      <span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ease-expo" :class="checked ? 'translate-x-5' : ''" />
    </button>
  </div>
</template>
