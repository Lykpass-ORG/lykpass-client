<script setup lang="ts">
import { ArrowUp } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
const props = defineProps<{ event: LykEvent }>()
interface Msg { role: 'you' | 'boris'; text: string; source?: string; known?: boolean }
const msgs = ref<Msg[]>([])
const text = ref('')
const thinking = ref(false)
const suggestions = computed(() => ['What does it cost?', 'Is there parking?', "What's the refund policy?", props.event.stream ? 'How do I join the stream?' : 'Who is it for?'])

const ask = (q: string) => {
  if (!q.trim()) return
  msgs.value.push({ role: 'you', text: q })
  text.value = ''
  thinking.value = true
  setTimeout(() => {
    const a = answerEventQuestion(props.event, q)
    msgs.value.push({ role: 'boris', text: a.text, source: a.source, known: a.known })
    thinking.value = false
  }, 650)
}
</script>

<template>
  <section aria-labelledby="qa-h" class="rounded-[var(--radius-panel)] bg-tint p-5 sm:p-7">
    <div class="flex items-center justify-between gap-3">
      <h2 id="qa-h" class="flex items-center gap-3 font-display text-2xl font-bold"><BrandBoris :size="38" :thinking="thinking" /> Ask about this event</h2>
      <UiAiLabel />
    </div>
    <p class="mt-2 text-sm text-mute">Answers come only from this event's own details and policies.</p>
    <div class="mt-5 space-y-3" aria-live="polite">
      <div v-for="(m, i) in msgs" :key="i" class="flex" :class="m.role === 'you' ? 'justify-end' : ''">
        <div class="max-w-[85%] rounded-3xl px-4 py-3 text-[0.95rem]" :class="m.role === 'you' ? 'bg-night text-white' : 'bg-surface ring-1 ring-line'">
          <p>{{ m.text }}</p>
          <p v-if="m.source" class="mt-1.5 text-xs" :class="m.known ? 'text-mute' : 'text-warn'">Source: {{ m.source }}</p>
        </div>
      </div>
      <p v-if="thinking" class="text-sm text-mute">Checking the event details…</p>
    </div>
    <UiCollapse id="qa-suggestions" title="Suggested questions" class="mt-4">
          <ul class="flex flex-wrap gap-2">
      <li v-for="s in suggestions" :key="s"><button type="button" class="rounded-full bg-surface px-3.5 py-2 text-sm font-medium ring-1 ring-line hover:bg-tint-2" @click="ask(s)">{{ s }}</button></li>
    </ul>
    </UiCollapse>
    <form class="mt-4 flex items-center gap-2 rounded-full bg-surface p-1.5 pl-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand" @submit.prevent="ask(text)">
      <label for="qa-in" class="sr-only">Ask a question about this event</label>
      <input id="qa-in" v-model="text" class="field-bare min-w-0 flex-1 bg-transparent py-2 text-[0.95rem]" placeholder="Ask anything about this event" autocomplete="off" />
      <button type="submit" class="grid h-10 w-10 place-items-center rounded-full bg-brand text-on-brand hover:bg-brand-deep" aria-label="Send"><ArrowUp class="h-4 w-4" aria-hidden /></button>
    </form>
  </section>
</template>
