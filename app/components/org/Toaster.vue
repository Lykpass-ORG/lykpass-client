<script setup lang="ts">
import { CheckCircle2, TriangleAlert, X } from 'lucide-vue-next'
/** `lifted`: the page has a bar along the bottom up to wide screens (layouts/me.vue). */
defineProps<{ lifted?: boolean }>()
const { t } = useI18n()
const list = useToasts()
const { dismiss } = useToast()
</script>

<template>
  <Teleport to="body">
    <!-- z-[126]: above dialogs (120) and open pickers (125), below confirm/idle prompts (130+). -->
    <div class="pointer-events-none fixed inset-x-0 bottom-20 z-[126] flex flex-col items-center gap-2 px-4" :class="lifted ? 'lg:bottom-6' : 'sm:bottom-6'" aria-live="polite">
      <TransitionGroup name="toast">
        <div v-for="item in list" :key="item.id" class="pointer-events-auto flex max-w-full items-center gap-3 rounded-card bg-night py-3 pl-4 pr-2 text-sm text-white shadow-lift max-sm:py-2 sm:max-w-md" role="status">
          <component :is="item.tone === 'ok' ? CheckCircle2 : TriangleAlert" class="h-4 w-4 shrink-0" :class="item.tone === 'ok' ? 'text-ok' : 'text-warn'" aria-hidden />
          <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ item.text }}</span>
          <button v-if="item.action" type="button" class="shrink-0 rounded-tag bg-white/15 px-3 py-1.5 font-semibold hover:bg-white/25 active:bg-white/25 max-sm:min-h-10" @click="item.action.run(); dismiss(item.id)">{{ item.action.label }}</button>
          <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10 active:bg-white/10 sm:h-8 sm:w-8" :aria-label="t('org.toast.dismiss')" @click="dismiss(item.id)"><X class="h-4 w-4" aria-hidden /></button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
