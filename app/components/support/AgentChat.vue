<script setup lang="ts">
import { ArrowUp, Check, Headset } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
const props = defineProps<{ summary?: string }>()
interface Line { id: number; role: 'you' | 'system'; text: string }
const orders = useOrders()
const boron = useState<{ role: string; text: string }[]>('support-boron', () => [])
const st = useState('support-agent', () => ({ started: false, ref: '', topic: 'tickets', orderId: 'none', note: '', lines: [] as Line[] }))
let n = 0
const topics = [{ value: 'tickets', label: 'Tickets and orders' }, { value: 'refund', label: 'A refund' }, { value: 'group', label: 'Group tickets' }, { value: 'online', label: 'Joining an online event' }, { value: 'payment', label: 'A payment' }, { value: 'other', label: 'Something else' }]
const orderOptions = computed(() => [{ value: 'none', label: 'Not about a specific order' }, ...orders.value.map((o) => ({ value: o.id, label: `${o.tierName} · ${getEvent(o.eventSlug)?.title ?? 'Event'}`, hint: o.id }))])
const message = ref(props.summary ?? '')
watch(() => props.summary, (v) => { if (v && !st.value.started) message.value = v })
const shareBoron = ref(true)
const touched = ref(false)
const text = ref('')
const hasBoron = computed(() => boron.value.some((m) => m.role === 'you'))
const start = () => {
  touched.value = true
  if (message.value.trim().length < 10) return
  const ref_ = `SUP-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
  const topic = topics.find((t) => t.value === st.value.topic)?.label
  const sum = shareBoron.value && hasBoron.value ? boron.value.filter((m) => m.role === 'you').map((m) => m.text).join(' / ') : ''
  st.value = { ...st.value, started: true, ref: ref_, lines: [
    { id: ++n, role: 'you', text: message.value.trim() },
    { id: ++n, role: 'system', text: `Request ${ref_} received${topic ? ` · ${topic}` : ''}. You're in the queue. An agent replies here and by email.` },
    ...(sum ? [{ id: ++n, role: 'system' as const, text: `Your earlier chat with Boron was attached so you don't have to repeat yourself: ${sum}` }] : []),
  ] }
}
const send = () => { const v = text.value.trim(); if (!v) return; st.value.lines.push({ id: ++n, role: 'you', text: v }); text.value = '' }
const reset = () => { st.value = { started: false, ref: '', topic: 'tickets', orderId: 'none', note: '', lines: [] }; message.value = ''; touched.value = false }
const inputCls = 'w-full rounded-[14px] border border-line bg-paper px-4 py-3 focus:border-brand focus:outline-none'
</script>

<template>
  <div>
    <div v-if="!st.started" class="space-y-4">
      <div class="flex items-start gap-3 rounded-2xl bg-tint p-4 text-sm"><Headset class="mt-0.5 h-4 w-4 shrink-0 text-brand-ink" aria-hidden /><p class="text-mute">A person on the support team reads every request. If no agent is online right now, you'll get the reply by email. We can't see anyone else's orders or take payment details in chat.</p></div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="mb-1.5 block text-sm font-semibold">What is it about?</label><UiAppSelect v-model="st.topic" :options="topics" label="Topic" /></div>
        <div><label class="mb-1.5 block text-sm font-semibold">Which order?</label><UiAppSelect v-model="st.orderId" :options="orderOptions" label="Order" /></div>
      </div>
      <div><label for="am" class="mb-1.5 block text-sm font-semibold">Tell us what's happening</label><textarea id="am" v-model="message" rows="4" :class="inputCls" placeholder="Describe the problem in a few words. Please don't include card numbers or passwords." /><p v-if="touched && message.trim().length < 10" class="mt-1 text-sm text-bad">Add a little more detail so the agent can help first time.</p></div>
      <label v-if="hasBoron" class="flex items-start gap-3 text-sm"><input v-model="shareBoron" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> Attach my chat with Boron so I don't have to repeat myself.</label>
      <UiAppButton size="lg" @click="start"><Headset class="h-4 w-4" aria-hidden /> Start chat with an agent</UiAppButton>
    </div>
    <div v-else>
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-warn-tint px-4 py-2.5 text-sm text-warn"><span class="inline-flex items-center gap-2 font-semibold"><span class="live-dot h-2 w-2 rounded-full bg-warn" /> In the queue · {{ st.ref }}</span><button type="button" class="font-semibold underline" @click="reset">New request</button></div>
      <div class="mt-4 max-h-[26rem] min-h-[12rem] space-y-3 overflow-y-auto pr-1" aria-live="polite">
        <div v-for="l in st.lines" :key="l.id" class="flex" :class="l.role === 'you' ? 'justify-end' : ''">
          <p v-if="l.role === 'system'" class="flex w-full items-start gap-2 rounded-2xl bg-ok-tint p-3 text-sm text-ok"><Check class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ l.text }}</p>
          <p v-else class="max-w-[88%] rounded-[20px] rounded-br-md bg-night px-4 py-3 text-[0.95rem] text-white">{{ l.text }}</p>
        </div>
      </div>
      <form class="mt-3 flex items-center gap-2 rounded-full bg-surface p-1.5 pl-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand" @submit.prevent="send">
        <label for="as" class="sr-only">Message the agent</label>
        <input id="as" v-model="text" class="field-bare min-w-0 flex-1 bg-transparent py-2 text-[0.95rem]" placeholder="Add more details for the agent" autocomplete="off" />
        <button type="submit" class="grid h-10 w-10 place-items-center rounded-full bg-brand text-on-brand hover:bg-brand-deep" aria-label="Send"><ArrowUp class="h-4 w-4" aria-hidden /></button>
      </form>
    </div>
  </div>
</template>
