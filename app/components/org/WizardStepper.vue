<script setup lang="ts">
import { Check } from 'lucide-vue-next'
defineProps<{ steps: readonly string[]; current: number }>()
const { t } = useI18n()
</script>

<template>
  <ol class="flex items-start" :aria-label="t('builder.stepper.progress')">
    <li v-for="(s, i) in steps" :key="s" class="flex min-w-0 items-start" :class="i < steps.length - 1 ? 'flex-1' : 'flex-none'" :aria-current="i === current ? 'step' : undefined">
      <div class="flex flex-col items-center gap-2">
        <span class="relative grid h-9 w-9 place-items-center rounded-full text-sm font-semibold transition-[background-color,color,transform,box-shadow] duration-500 ease-expo"
          :class="i < current ? 'bg-ok text-white' : i === current ? 'scale-110 bg-brand text-on-brand shadow-[0_0_0_6px_color-mix(in_srgb,var(--brand)_20%,transparent)]' : 'bg-surface text-mute ring-1 ring-line'">
          <Check class="absolute h-4 w-4 transition-[opacity,transform] duration-500 ease-expo" :class="i < current ? 'scale-100 opacity-100' : 'scale-50 opacity-0'" aria-hidden />
          <span class="transition-opacity duration-300" :class="i < current ? 'opacity-0' : 'opacity-100'">{{ i + 1 }}</span>
        </span>
        <span class="text-xs font-semibold transition-colors duration-300" :class="[i === current ? 'text-ink' : 'text-mute', i === current ? '' : 'hidden sm:block']">{{ s }}</span>
      </div>
      <div v-if="i < steps.length - 1" class="relative mx-2 mt-[1.05rem] h-1 flex-1 overflow-hidden rounded-full bg-line sm:mx-3" aria-hidden="true">
        <span class="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-ok to-brand transition-[width] duration-700 ease-expo" :style="{ width: i < current ? '100%' : '0%' }" />
        <span v-if="i === current" class="absolute inset-y-0 left-0 w-1/3 animate-[stepper-run_1.6s_ease-in-out_infinite] rounded-full bg-brand/45" />
      </div>
    </li>
  </ol>
</template>
