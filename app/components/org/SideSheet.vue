<script setup lang="ts">
import { X } from 'lucide-vue-next'
/**
 * A panel for a task beside the page it belongs to: from the bottom on a phone, at the right on a wide
 * screen. Escape, the backdrop and the cross close it unless `busy`, or while an "are you sure?" is up.
 */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ title: string; sub?: string; busy?: boolean }>()
const { t } = useI18n()
const { open: asking } = useConfirm()
const uid = useId()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
const close = () => { if (!props.busy && !asking.value) open.value = false }
// On the window, after the document: a picker open inside (usePopover) takes Escape for itself and stops it there.
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
watch(open, (v) => { if (!import.meta.client) return; if (v) window.addEventListener('keydown', onKey); else window.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => { if (import.meta.client) window.removeEventListener('keydown', onKey) })
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" :aria-labelledby="`${uid}-h`">
        <div class="absolute inset-0 bg-night/45" aria-hidden="true" @click="close" />
        <div ref="panel" tabindex="-1" class="sheet-panel absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col rounded-t-panel bg-surface shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:max-h-none sm:w-[32rem] sm:rounded-panel">
          <div class="flex items-start justify-between gap-3 border-b border-sep p-5 sm:px-6">
            <div class="min-w-0"><h2 :id="`${uid}-h`" class="font-display text-2xl font-semibold [overflow-wrap:anywhere]">{{ title }}</h2><p v-if="sub" class="mt-1 text-sm text-mute [overflow-wrap:anywhere]">{{ sub }}</p></div>
            <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2 active:bg-tint-2 sm:h-9 sm:w-9" :aria-label="t('common.close')" @click="close"><X class="h-4 w-4" aria-hidden /></button>
          </div>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
