<script setup lang="ts">
import { ArrowUp, Eraser, RefreshCw, X } from 'lucide-vue-next'
const emit = defineEmits<{ close: [] }>()
const msgs = useBoronChat()
const flags = useAiFlags()
const pending = useBoronPending()
const events = useOrgEvents()
const orders = useOrders()
const org = useOrganizer()
const route = useRoute()
const text = ref('')
const busy = ref(false)
const failed = ref<string | null>(null)
const scroller = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)

const chips = computed(() => {
  const p = route.path
  if (p.startsWith('/organizer/attendees')) return ['Find Ada Okafor', 'Create a guest list', 'How many group tickets?', 'Expected show-up rate?']
  if (p.startsWith('/organizer/new')) return ['What should I charge?', 'How do group tickets work?', 'Create an event']
  if (p.startsWith('/organizer/marketing')) return ['Draft a campaign', 'Which tier sells best?', 'Is anything sold out?']
  if (p.startsWith('/organizer/stream')) return ['How do I set up a stream?', 'Open Stream hub']
  return ['How are my sales?', 'Which tier sells best?', 'Will Rooftop Jazz Night sell out?', 'Create a guest list']
})
const grow = () => { const el = input.value; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 130)}px` }
const toEnd = () => nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' }))
const ask = (v: string) => {
  busy.value = true; failed.value = null; toEnd()
  setTimeout(() => {
    try {
      // Offline or an engine error must never strand the user: say so and keep the dashboard usable.
      if (!navigator.onLine) throw new Error('offline')
      const r = answerOrganizer(v, events.value, orders.value, org.value.guests)
      msgs.value.push({ id: nextMsgId(), role: 'boron', ...r })
    } catch {
      failed.value = v
    }
    busy.value = false; toEnd()
  }, 650)
}
const send = (q: string) => {
  const v = q.trim()
  if (!v || busy.value || !flags.value.organizer) return
  msgs.value.push({ id: nextMsgId(), role: 'you', text: v })
  text.value = ''; nextTick(grow)
  ask(v)
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text.value) } }
const clear = () => { msgs.value = [boronWelcome()]; failed.value = null }
const go = (to: string) => { navigateTo(to); emit('close') }
onMounted(() => {
  toEnd()
  if (pending.value) { const q = pending.value; pending.value = ''; send(q) }
  else setTimeout(() => input.value?.focus(), 380)
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col overflow-hidden bg-surface">
    <header class="flex shrink-0 items-center gap-3 px-4 pb-3 pt-4">
      <div class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tint"><BrandBoron :size="34" :thinking="busy" title="Boron" /></div>
      <div class="min-w-0 flex-1">
        <h2 class="font-display text-lg font-bold leading-tight">Boron</h2>
        <p class="flex items-center gap-1.5 text-xs text-mute"><i class="h-1.5 w-1.5 rounded-full bg-ok shadow-[0_0_0_3px_color-mix(in_srgb,var(--ok)_20%,transparent)]" /> Reads your events and sales · AI-assisted</p>
      </div>
      <button type="button" class="grid h-9 w-9 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" aria-label="Clear conversation" title="Clear conversation" @click="clear"><Eraser class="h-4 w-4" aria-hidden /></button>
      <button type="button" class="grid h-9 w-9 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" aria-label="Close Boron" @click="emit('close')"><X class="h-[1.1rem] w-[1.1rem]" aria-hidden /></button>
    </header>

    <div v-if="!flags.organizer" class="mx-4 mb-2 rounded-2xl bg-warn-tint p-3 text-sm text-warn" role="status">Boron is switched off by Lykpass for now. Your dashboard, attendees, guest list and every other tool still work.</div>
    <div ref="scroller" class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-3" aria-live="polite">
      <div v-for="m in msgs" :key="m.id" class="flex" :class="m.role === 'you' ? 'justify-end' : ''">
        <div class="dash-in max-w-[90%] rounded-[20px] px-4 py-3 text-[0.93rem] leading-relaxed" :class="m.role === 'you' ? 'rounded-br-md bg-night text-white' : 'rounded-bl-md bg-grp'">
          <p>{{ m.text }}</p>
          <p v-if="m.basis" class="mt-1.5 text-[0.72rem] text-mute">Based on: {{ m.basis }}</p>
          <div v-if="m.actions?.length" class="mt-2.5 flex flex-wrap gap-2"><button v-for="a in m.actions" :key="a.to" type="button" class="rounded-full bg-brand px-3.5 py-1.5 text-sm font-semibold text-on-brand hover:bg-brand-deep" @click="go(a.to)">{{ a.label }}</button></div>
        </div>
      </div>
      <div v-if="busy" class="flex"><div class="inline-flex gap-1 rounded-[20px] rounded-bl-md bg-grp px-4 py-3.5" aria-label="Boron is thinking"><span v-for="i in 3" :key="i" class="typing-dot h-1.5 w-1.5 rounded-full bg-mute" :style="{ animationDelay: `${i * 0.15}s` }" /></div></div>
      <div v-if="failed" class="rounded-2xl bg-warn-tint p-3.5 text-sm text-warn" role="alert">
        <p class="font-semibold">Boron couldn't answer that right now.</p>
        <p class="mt-0.5">Your dashboard, attendees and guest list still work without it. You can try again.</p>
        <button type="button" class="mt-2 inline-flex items-center gap-1.5 font-semibold underline" @click="ask(failed!)"><RefreshCw class="h-3.5 w-3.5" aria-hidden /> Try again</button>
      </div>
    </div>

    <div class="shrink-0 px-3 pb-3">
      <UiCollapse id="boron-suggestions" title="Suggestions" class="mb-3">
        <ul class="flex flex-wrap gap-2"><li v-for="c in chips" :key="c"><button type="button" class="rounded-full bg-surface px-3.5 py-2 text-sm font-medium ring-1 ring-line hover:bg-tint-2" @click="send(c)">{{ c }}</button></li></ul>
      </UiCollapse>
      <form class="boron-composer" :data-busy="busy || undefined" @submit.prevent="send(text)">
        <div class="flex items-end gap-2 p-2 pl-4">
          <label for="boron-in" class="sr-only">Ask Boron</label>
          <textarea id="boron-in" ref="input" v-model="text" rows="1" class="field-bare max-h-[130px] min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[0.95rem]" placeholder="Ask Boron anything…" :disabled="!flags.organizer" @input="grow" @keydown="onKey" />
          <button type="submit" class="grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors" :class="text.trim() && !busy ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'bg-line text-mute'" :disabled="!text.trim() || busy" aria-label="Send"><ArrowUp class="h-4 w-4" aria-hidden /></button>
        </div>
      </form>
      <p class="mt-2 px-2 text-center text-[0.7rem] text-mute">Boron answers from your data and can't publish, send or change anything.</p>
    </div>
  </div>
</template>
