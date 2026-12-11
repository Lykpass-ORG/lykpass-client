<script setup lang="ts">
import { Check } from 'lucide-vue-next'
/**
 * Where someone is in a wizard, in two shapes. Full (wide screens): every step as a numbered dot with
 * its name; a step already visited is a button back to it. `compact` (phones, and any width where seven
 * names don't fit): "Step 3 of 7 · When" over a segmented bar, which stays readable at 320 px however
 * long the names are in German.
 */
const props = defineProps<{ steps: readonly string[]; current: number; compact?: boolean; /** The furthest step reached: up to it, steps can be gone back (or forward) to. */ reached?: number }>()
const emit = defineEmits<{ go: [step: number] }>()
const { t } = useI18n()
const open = (i: number) => i !== props.current && i <= (props.reached ?? props.current)
</script>

<template>
  <div v-if="compact" class="min-w-0">
    <p class="flex min-w-0 items-baseline gap-1.5 text-sm" aria-live="polite">
      <span class="tabular shrink-0 font-semibold">{{ t('builder.stepper.stepOf', { n: current + 1, total: steps.length }) }}</span>
      <span class="shrink-0 text-mute" aria-hidden="true">·</span>
      <span class="min-w-0 truncate text-mute">{{ steps[current] }}</span>
    </p>
    <div class="mt-2 flex gap-1" role="progressbar" aria-valuemin="1" :aria-valuemax="steps.length" :aria-valuenow="current + 1" :aria-valuetext="t('builder.footer.stepOf', { n: current + 1, total: steps.length, name: steps[current] })" :aria-label="t('builder.stepper.progress')">
      <span v-for="(s, i) in steps" :key="s" class="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line">
        <span class="block h-full origin-left rounded-full transition-transform duration-500 ease-expo motion-reduce:transition-none" :class="[i < current ? 'bg-ok' : 'bg-brand', i <= current ? 'scale-x-100' : 'scale-x-0']" />
      </span>
    </div>
  </div>

  <ol v-else class="flex items-start" :aria-label="t('builder.stepper.progress')">
    <li v-for="(s, i) in steps" :key="s" class="flex min-w-0 items-start" :class="i < steps.length - 1 ? 'flex-1' : 'flex-none'" :aria-current="i === current ? 'step' : undefined">
      <component :is="open(i) ? 'button' : 'div'" :type="open(i) ? 'button' : undefined" class="group flex w-16 shrink-0 flex-col items-center gap-1.5 rounded-ctl outline-none" :class="open(i) ? 'cursor-pointer focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper' : ''" :aria-label="open(i) ? t('builder.stepper.goTo', { name: s }) : undefined" @click="open(i) && emit('go', i)">
        <span class="relative grid h-8 w-8 place-items-center rounded-full text-sm font-semibold transition-[background-color,color,transform,box-shadow] duration-500 ease-expo motion-reduce:transition-none"
          :class="i < current ? 'bg-ok text-white' : i === current ? 'scale-110 bg-brand text-on-brand shadow-[0_0_0_5px_color-mix(in_srgb,var(--brand)_20%,transparent)]' : open(i) ? 'bg-tint-2 text-ink' : 'bg-surface text-mute ring-1 ring-line'">
          <Check class="absolute h-4 w-4 transition-[opacity,transform] duration-500 ease-expo motion-reduce:transition-none" :class="i < current ? 'scale-100 opacity-100' : 'scale-50 opacity-0'" aria-hidden />
          <span class="transition-opacity duration-300 motion-reduce:transition-none" :class="i < current ? 'opacity-0' : 'opacity-100'">{{ i + 1 }}</span>
        </span>
        <span class="max-w-full truncate text-xs font-semibold transition-colors duration-300" :class="i === current ? 'text-ink' : 'text-mute group-hover:text-ink'">{{ s }}</span>
      </component>
      <div v-if="i < steps.length - 1" class="relative -mx-2 mt-[0.9rem] h-1 min-w-3 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span class="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-ok to-brand transition-[width] duration-700 ease-expo motion-reduce:transition-none" :style="{ width: i < current ? '100%' : '0%' }" />
        <span v-if="i === current" class="absolute inset-y-0 left-0 w-1/3 animate-[stepper-run_1.6s_ease-in-out_infinite] rounded-full bg-brand/45 motion-reduce:hidden" />
      </div>
    </li>
  </ol>
</template>
