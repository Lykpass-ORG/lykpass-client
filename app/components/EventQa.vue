<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
const props = defineProps<{ event: LykEvent }>()
const { t } = useI18n()
interface Msg { role: 'you' | 'boris'; text: string; source?: string; known?: boolean }
const msgs = ref<Msg[]>([])
const text = ref('')
const thinking = ref(false)
const suggestions = computed(() => [t('event.qa.suggest.cost'), t('event.qa.suggest.parking'), t('event.qa.suggest.refund'), props.event.stream ? t('event.qa.suggest.stream') : t('event.qa.suggest.who')].filter((s) => !msgs.value.some((m) => m.role === 'you' && m.text === s)))

const ask = (q: string) => {
  if (!q.trim() || thinking.value) return
  msgs.value.push({ role: 'you', text: q.trim() })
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
  <section aria-labelledby="qa-h" class="rounded-panel bg-tint p-4 sm:p-7">
    <div class="flex items-center gap-3">
      <BrandBoris :size="40" :thinking="thinking" />
      <div class="min-w-0"><h2 id="qa-h" class="font-display text-2xl font-semibold leading-tight">{{ t('event.qa.title') }}</h2><p class="text-sm text-mute">{{ t('site.aiLabel') }}</p></div>
    </div>
    <p class="mt-3 text-sm text-mute">{{ t('event.qa.intro') }}</p>
    <div class="flex flex-col gap-3" :class="msgs.length ? 'mt-5' : ''" aria-live="polite">
      <div v-for="(m, i) in msgs" :key="i" class="max-w-[88%] rounded-card px-4 py-3 text-base leading-relaxed [overflow-wrap:anywhere] sm:text-[0.95rem]" :class="m.role === 'you' ? 'self-end rounded-br-tag bg-pick text-on-pick' : 'self-start rounded-bl-tag bg-surface ring-1 ring-line'">
        <p>{{ m.text }}</p>
        <p v-if="m.source" class="mt-1.5 text-xs" :class="m.known ? 'text-mute' : 'text-warn'">{{ t('event.qa.source.label', { source: m.source }) }}</p>
      </div>
      <div v-if="thinking" class="inline-flex gap-1 self-start rounded-card rounded-bl-tag bg-surface px-4 py-4 ring-1 ring-line" role="status"><span class="sr-only">{{ t('event.qa.thinking') }}</span><span v-for="i in 3" :key="i" class="typing-dot h-1.5 w-1.5 rounded-full bg-mute" :style="{ animationDelay: `${i * 0.15}s` }" aria-hidden="true" /></div>
    </div>
    <ul v-if="suggestions.length" class="mt-4 divide-y divide-line overflow-hidden rounded-card bg-surface ring-1 ring-line" :aria-label="t('event.qa.suggested')">
      <li v-for="s in suggestions" :key="s"><button type="button" class="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left font-medium hover:bg-tint active:bg-tint sm:text-[0.95rem]" @click="ask(s)">{{ s }}<ArrowRight class="h-4 w-4 shrink-0 text-mute" aria-hidden /></button></li>
    </ul>
    <SupportComposer id="qa-in" v-model="text" class="mt-3" :label="t('event.qa.inputLabel')" :placeholder="t('event.qa.placeholder')" :busy="thinking" @send="ask(text)" />
  </section>
</template>
