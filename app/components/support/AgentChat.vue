<script setup lang="ts">
import { ArrowUp, Check, Headset } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
const props = defineProps<{ summary?: string }>()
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
  if (message.value.trim().length < 10) return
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
const send = () => { const v = text.value.trim(); if (!v) return; st.value.lines.push({ id: ++n, role: 'you', text: v }); text.value = '' }
const reset = () => { st.value = { started: false, ref: '', topic: 'tickets', orderId: 'none', note: '', lines: [] }; message.value = ''; touched.value = false }
const inputCls = 'w-full rounded-card border border-line bg-paper px-4 py-3 field-draw focus:outline-none'
</script>

<template>
  <div>
    <div v-if="!st.started" class="space-y-4">
      <div class="flex items-start gap-3 rounded-card bg-tint p-4 text-sm"><Headset class="mt-0.5 h-4 w-4 shrink-0 text-brand-ink" aria-hidden /><p class="text-mute">{{ t('support.agent.intro') }}</p></div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="mb-1.5 block text-sm font-medium">{{ t('support.agent.about') }}</label><UiAppSelect v-model="st.topic" :options="topics" :label="t('support.agent.topicLabel')" /></div>
        <div><label class="mb-1.5 block text-sm font-medium">{{ t('support.agent.which') }}</label><UiAppSelect v-model="st.orderId" :options="orderOptions" :label="t('support.agent.orderLabel')" /></div>
      </div>
      <div><label for="am" class="mb-1.5 block text-sm font-medium">{{ t('support.agent.tell') }}</label><textarea id="am" v-model="message" rows="4" :class="inputCls" :placeholder="t('support.agent.placeholder')" /><p v-if="touched && message.trim().length < 10" class="mt-1 text-sm text-bad">{{ t('support.agent.moreDetail') }}</p></div>
      <label v-if="hasBoris" class="flex items-start gap-3 py-1 text-sm"><input v-model="shareBoris" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" /> {{ t('support.agent.attach') }}</label>
      <UiAppButton size="lg" class="w-full sm:w-auto" @click="start"><Headset class="h-4 w-4" aria-hidden /> {{ t('support.agent.start') }}</UiAppButton>
    </div>
    <div v-else>
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-card bg-warn-tint px-4 py-2.5 text-sm text-warn"><span class="inline-flex items-center gap-2 font-semibold"><span class="live-dot h-2 w-2 rounded-full bg-warn" /> {{ t('support.agent.queue', { ref: st.ref }) }}</span><button type="button" class="-my-1.5 inline-flex min-h-10 items-center font-semibold underline" @click="reset">{{ t('support.agent.newRequest') }}</button></div>
      <div class="mt-4 max-h-[min(26rem,60dvh)] min-h-[12rem] space-y-3 overflow-y-auto overscroll-contain pr-1" aria-live="polite">
        <div v-for="l in st.lines" :key="l.id" class="flex" :class="l.role === 'you' ? 'justify-end' : ''">
          <p v-if="l.role === 'system'" class="flex w-full items-start gap-2 rounded-card bg-ok-tint p-3 text-sm text-ok"><Check class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ lineText(l) }}</p>
          <p v-else class="max-w-[88%] rounded-panel rounded-br-md bg-night px-4 py-3 text-[0.95rem] text-white [overflow-wrap:anywhere]">{{ l.text }}</p>
        </div>
      </div>
      <form class="mt-3 flex items-center gap-2 rounded-ctl bg-surface p-1.5 pl-4 border border-line field-draw" @submit.prevent="send">
        <label for="as" class="sr-only">{{ t('support.agent.messageLabel') }}</label>
        <input id="as" v-model="text" class="field-bare min-w-0 flex-1 bg-transparent py-2 text-base sm:text-[0.95rem]" enterkeyhint="send" :placeholder="t('support.agent.messagePlaceholder')" autocomplete="off" />
        <button type="submit" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-on-brand hover:bg-brand-deep" :aria-label="t('support.send')"><ArrowUp class="h-4 w-4" aria-hidden /></button>
      </form>
    </div>
  </div>
</template>
