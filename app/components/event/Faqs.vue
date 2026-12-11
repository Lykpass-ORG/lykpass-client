<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import type { EventFaq } from '~/types'
// The organizer's questions and answers: each question is a button that opens its answer.
defineProps<{ faqs: EventFaq[] }>()
const uid = useId()
const open = ref<number[]>([])
const toggle = (i: number) => { open.value = open.value.includes(i) ? open.value.filter((x) => x !== i) : [...open.value, i] }
</script>

<template>
  <ul class="border-t border-line">
    <li v-for="(f, i) in faqs" :key="i" class="border-b border-line">
      <h3>
        <button :id="`${uid}-q${i}`" type="button" class="flex w-full items-start justify-between gap-4 py-4 text-left font-medium" :aria-expanded="open.includes(i)" :aria-controls="`${uid}-a${i}`" @click="toggle(i)">
          <span class="min-w-0 [overflow-wrap:anywhere]">{{ f.question }}</span>
          <ChevronDown class="mt-0.5 h-5 w-5 shrink-0 text-mute transition-transform duration-300 motion-reduce:transition-none" :class="open.includes(i) ? 'rotate-180' : ''" :stroke-width="1.5" aria-hidden />
        </button>
      </h3>
      <div :id="`${uid}-a${i}`" role="region" :aria-labelledby="`${uid}-q${i}`" class="grid transition-[grid-template-rows] duration-300 ease-expo motion-reduce:transition-none" :class="open.includes(i) ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
        <div class="overflow-hidden" :inert="!open.includes(i)"><p class="max-w-prose whitespace-pre-line pb-4 text-ink-2 [overflow-wrap:anywhere]">{{ f.answer }}</p></div>
      </div>
    </li>
  </ul>
</template>
