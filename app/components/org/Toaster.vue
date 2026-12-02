<script setup lang="ts">
import { CheckCircle2, TriangleAlert, X } from 'lucide-vue-next'
const list = useToasts()
const { dismiss } = useToast()
</script>

<template>
  <Teleport to="body">
    <div class="pointer-events-none fixed inset-x-0 bottom-20 z-[110] flex flex-col items-center gap-2 px-4 sm:bottom-6" aria-live="polite">
      <TransitionGroup name="toast">
        <div v-for="t in list" :key="t.id" class="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-night py-3 pl-4 pr-2 text-sm text-white shadow-lift" role="status">
          <component :is="t.tone === 'ok' ? CheckCircle2 : TriangleAlert" class="h-4 w-4 shrink-0" :class="t.tone === 'ok' ? 'text-ok' : 'text-warn'" aria-hidden />
          <span class="min-w-0 flex-1">{{ t.text }}</span>
          <button v-if="t.action" type="button" class="shrink-0 rounded-full bg-white/15 px-3 py-1.5 font-semibold hover:bg-white/25" @click="t.action.run(); dismiss(t.id)">{{ t.action.label }}</button>
          <button type="button" class="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10" aria-label="Dismiss" @click="dismiss(t.id)"><X class="h-4 w-4" aria-hidden /></button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
