<script setup lang="ts">
import { Check, Headset } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
/** `full`: the chat fills the phone's screen, so the form or the conversation takes the height that is left. */
const props = defineProps<{ summary?: string; full?: boolean; keyboard?: boolean }>()
/** System lines keep an i18n key and params so they follow language switches; typed lines keep the text as written. */
interface Line { id: number; role: 'you' | 'system'; text: string; key?: string; params?: Record<string, string> }
const { t } = useI18n()
const orders = useOrders()
const boris = useState<{ role: string; text: string }[]>('support-boris', () => [])
const st = useState('support-agent', () => ({ started: false, ref: '', topic: 'tickets', orderId: 'none', note: '', lines: [] as Line[] }))
let n = 0
const topics = computed(() => ['tickets', 'refund', 'group', 'online', 'payment', 'other'].map((value) => ({ value, label: t(`support.agent.topics.${value}`) })))
const orderOptions = computed(() => [{ value: 'none', label: t('support.agent.noOrder') }, ...orders.value.map((o) => ({ value: o.id, label: `${o.tierName} · ${getEvent(o.eventSlug)?.title ?? t('support.agent.eventFallback')}`, hint: o.id }))])
const message = ref(props.summary ?? '')
watch(() => props.summary, (v) => { if (v && !st.value.started) message.value = v })
const shareBoris = ref(true)
const touched = ref(false)
const text = ref('')
const hasBoris = computed(() => boris.value.some((m) => m.role === 'you'))
const start = () => {
  touched.value = true
  if (message.value.trim().length < 10) { void nextTick(() => document.getElementById('am')?.focus()); return }
  const ref_ = `SUP-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
  const topic = topics.value.some((x) => x.value === st.value.topic) ? st.value.topic : ''
  const sum = shareBoris.value && hasBoris.value ? boris.value.filter((m) => m.role === 'you').map((m) => m.text).join(' / ') : ''
  st.value = { ...st.value, started: true, ref: ref_, lines: [
    { id: ++n, role: 'you', text: message.value.trim() },
    { id: ++n, role: 'system', text: '', key: topic ? 'support.agent.received' : 'support.agent.receivedNoTopic', params: { ref: ref_, topic } },
    ...(sum ? [{ id: ++n, role: 'system' as const, text: '', key: 'support.agent.attached', params: { summary: sum } }] : []),
  ] }
}
/** Topic params hold the topic value; translate it at render time. */
const lineText = (l: Line) => {
  if (!l.key) return l.text
  const p = { ...l.params }
  if (p.topic) p.topic = t(`support.agent.topics.${p.topic}`)
  return t(l.key, p)
}
const scroller = ref<HTMLElement | null>(null)
const toEnd = () => nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' }))
watch(() => props.keyboard, () => { if (st.value.started) toEnd() })
const send = () => { const v = text.value.trim(); if (!v) return; st.value.lines.push({ id: ++n, role: 'you', text: v }); text.value = ''; toEnd() }
const reset = () => { st.value = { started: false, ref: '', topic: 'tickets', orderId: 'none', note: '', lines: [] }; message.value = ''; touched.value = false }
const short = computed(() => touched.value && message.value.trim().length < 10)
const foot = computed(() => (props.full ? ['shrink-0 border-t border-line px-3 pt-2.5', props.keyboard ? 'pb-2.5' : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'] : 'mt-4'))
</script>

<template>
  <form v-if="!st.started" class="flex flex-col" :class="full ? 'min-h-0 flex-1' : ''" novalidate @submit.prevent="start">
    <div class="space-y-5" :class="full ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5' : ''">
      <p class="max-w-prose text-[0.95rem] text-mute">{{ t('support.agent.intro') }}</p>
      <div class="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <div class="min-w-0"><p class="mb-1.5 text-sm font-medium">{{ t('support.agent.about') }}</p><UiAppSelect v-model="st.topic" :options="topics" :label="t('support.agent.topicLabel')" /></div>
        <div class="min-w-0"><p class="mb-1.5 text-sm font-medium">{{ t('support.agent.which') }}</p><UiAppSelect v-model="st.orderId" :options="orderOptions" :label="t('support.agent.orderLabel')" /></div>
      </div>
      <div><label for="am" class="mb-1.5 block text-sm font-medium">{{ t('support.agent.tell') }}</label><p v-if="short" id="am-e" class="mb-1.5 text-sm text-bad" role="alert">{{ t('support.agent.moreDetail') }}</p><textarea id="am" v-model="message" rows="5" maxlength="2000" class="block w-full rounded-card border border-line bg-surface px-4 py-3 field-draw focus:outline-none" :placeholder="t('support.agent.placeholder')" :aria-invalid="short || undefined" :aria-describedby="short ? 'am-e' : undefined" /></div>
      <label v-if="hasBoris" class="flex min-h-11 items-center gap-3 text-sm"><input v-model="shareBoris" type="checkbox" class="h-5 w-5 shrink-0 accent-[var(--brand)]" /> {{ t('support.agent.attach') }}</label>
    </div>
    <div :class="foot"><UiAppButton type="submit" size="lg" class="w-full sm:w-auto"><Headset class="h-4 w-4" aria-hidden /> {{ t('support.agent.start') }}</UiAppButton></div>
  </form>
  <div v-else class="flex flex-col" :class="full ? 'min-h-0 flex-1' : ''">
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-x-4 bg-warn-tint px-4 py-1 text-sm text-warn" :class="full ? '' : 'rounded-card'"><span class="inline-flex min-h-10 items-center gap-2 font-semibold"><span class="live-dot h-2 w-2 rounded-full bg-warn" /> {{ t('support.agent.queue', { ref: st.ref }) }}</span><button type="button" class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 sm:min-h-10" @click="reset">{{ t('support.agent.newRequest') }}</button></div>
    <div ref="scroller" class="flex flex-col gap-3 overflow-y-auto overscroll-contain" :class="full ? 'min-h-0 flex-1 px-4 py-5' : 'mt-4 max-h-[min(26rem,60dvh)] min-h-[12rem] pr-1'" aria-live="polite">
      <template v-for="l in st.lines" :key="l.id">
        <p v-if="l.role === 'system'" class="flex items-start gap-2 rounded-card bg-ok-tint p-3 text-sm text-ok [overflow-wrap:anywhere]"><Check class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span class="min-w-0">{{ lineText(l) }}</span></p>
        <p v-else class="max-w-[88%] self-end whitespace-pre-line rounded-card rounded-br-tag bg-pick px-4 py-3 text-base leading-relaxed text-on-pick [overflow-wrap:anywhere] sm:text-[0.95rem]">{{ l.text }}</p>
      </template>
    </div>
    <div :class="foot"><SupportComposer id="as-in" v-model="text" :label="t('support.agent.messageLabel')" @send="send" /></div>
  </div>
</template>
