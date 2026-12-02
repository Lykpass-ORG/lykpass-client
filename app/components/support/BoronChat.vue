<script setup lang="ts">
import { ArrowUp } from 'lucide-vue-next'
import type { SupportAction } from '~/composables/useSupport'
interface Msg { role: 'you' | 'boron' | 'system'; text: string; tool?: string; actions?: SupportAction[]; confident?: boolean; done?: boolean }
const emit = defineEmits<{ handoff: [summary: string] }>()
const orders = useOrders()
const msgs = useState<Msg[]>('support-boron', () => [{ role: 'boron', text: "Hi, I'm Boron. I can check your orders, explain refund policies and help with transfers and joining online events. What do you need?" }])
const text = ref('')
const thinking = ref(false)
const pendingRefund = ref<string | null>(null)
const scroller = ref<HTMLElement | null>(null)
const suggestions = ['Where is my ticket?', 'I want a refund', "I can't enter the stream", 'How do I change a guest on my group ticket?']
const toEnd = () => nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' }))
const send = (q: string) => {
  if (!q.trim()) return
  msgs.value.push({ role: 'you', text: q }); text.value = ''; thinking.value = true; toEnd()
  setTimeout(() => { const r = answerSupport(q, orders.value); msgs.value.push({ role: 'boron', text: r.text, tool: r.tool, actions: r.actions, confident: r.confident }); thinking.value = false; toEnd() }, 700)
}
const act = (a: SupportAction, m: Msg) => {
  if (a.kind === 'link') return navigateTo(a.to)
  if (a.kind === 'refund') { pendingRefund.value = a.orderId; toEnd(); return }
  const asked = msgs.value.filter((x) => x.role === 'you').map((x) => x.text)
  m.done = true
  emit('handoff', asked.length ? `Asked Boron: ${asked.join(' / ')}` : '')
}
const confirmRefund = () => {
  const o = orders.value.find((x) => x.id === pendingRefund.value)
  if (o) { o.status = 'refund-requested'; msgs.value.push({ role: 'system', text: `Refund request sent for ${o.tierName} order ${o.id}. Status: refund requested. An admin decides, and any refund is paid through your payment provider.` }) }
  pendingRefund.value = null; toEnd()
}
</script>

<template>
  <div>
    <div ref="scroller" class="max-h-[30rem] min-h-[16rem] space-y-3 overflow-y-auto pr-1" aria-live="polite">
      <div v-for="(m, i) in msgs" :key="i" class="flex" :class="m.role === 'you' ? 'justify-end' : ''">
        <div v-if="m.role === 'system'" class="w-full rounded-2xl bg-ok-tint p-3 text-sm text-ok">{{ m.text }}</div>
        <div v-else class="max-w-[88%] rounded-[20px] px-4 py-3 text-[0.95rem]" :class="m.role === 'you' ? 'rounded-br-md bg-night text-white' : 'rounded-bl-md bg-tint'">
          <div v-if="m.role === 'boron'" class="mb-1.5 flex items-center gap-1.5"><BrandBoron :size="20" /><UiAiLabel /></div>
          <p>{{ m.text }}</p>
          <p v-if="m.tool" class="mt-1.5 text-xs" :class="m.confident === false ? 'text-warn' : 'text-mute'">{{ m.tool }}</p>
          <div v-if="m.actions && !m.done" class="mt-3 flex flex-wrap gap-2"><button v-for="a in m.actions" :key="a.label" type="button" class="rounded-full px-4 py-2 text-sm font-semibold transition-colors" :class="a.kind === 'refund' ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'bg-surface text-ink ring-1 ring-line hover:bg-tint-2'" @click="act(a, m)">{{ a.label }}</button></div>
        </div>
      </div>
      <p v-if="thinking" class="flex items-center gap-2 text-sm text-mute"><BrandBoron :size="20" thinking /> Checking your records…</p>
    </div>
    <div v-if="pendingRefund" class="mt-4 rounded-2xl bg-surface p-4 ring-1 ring-brand" role="alertdialog" aria-labelledby="rf-h">
      <p id="rf-h" class="font-semibold">Confirm refund request?</p>
      <p class="mt-1 text-sm text-mute">This submits a request for a human to review. It does not refund you automatically, and tickets stay valid until it's approved.</p>
      <div class="mt-3 flex gap-2"><UiAppButton @click="confirmRefund">Yes, send request</UiAppButton><UiAppButton variant="soft" @click="pendingRefund = null">Not now</UiAppButton></div>
    </div>
    <UiCollapse id="support-suggestions" title="Suggested questions" class="mt-4"><ul class="flex flex-wrap gap-2"><li v-for="s in suggestions" :key="s"><button type="button" class="rounded-full bg-surface px-3.5 py-2 text-sm font-medium ring-1 ring-line hover:bg-tint-2" @click="send(s)">{{ s }}</button></li></ul></UiCollapse>
    <form class="mt-3 flex items-center gap-2 rounded-full bg-surface p-1.5 pl-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand" @submit.prevent="send(text)">
      <label for="sup" class="sr-only">Message Boron</label>
      <input id="sup" v-model="text" class="field-bare min-w-0 flex-1 bg-transparent py-2 text-[0.95rem]" placeholder="Ask about an order, refund or ticket" autocomplete="off" />
      <button type="submit" class="grid h-10 w-10 place-items-center rounded-full bg-brand text-on-brand hover:bg-brand-deep" aria-label="Send"><ArrowUp class="h-4 w-4" aria-hidden /></button>
    </form>
  </div>
</template>
