<script setup lang="ts">
import { Check, Circle } from 'lucide-vue-next'
/** "Before you publish": what is done and what is still missing, each with a word on how to fix it. */
defineProps<{ items: { ok: boolean; label: string; hint?: string }[]; title?: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="min-w-0">
    <p class="font-display text-base font-semibold">{{ title ?? t('builder.preview.checklistTitle') }}</p>
    <ul class="mt-3 space-y-2 text-sm">
      <li v-for="c in items" :key="c.label" class="flex items-start gap-2.5" :class="c.ok ? '' : 'text-mute'">
        <Check v-if="c.ok" class="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden /><Circle v-else class="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span class="min-w-0"><span class="sr-only">{{ c.ok ? t('orgEvents.ready.done') : t('orgEvents.ready.missing') }}: </span>{{ c.label }}<span v-if="!c.ok && c.hint" class="block text-xs">{{ c.hint }}</span></span>
      </li>
    </ul>
  </div>
</template>
