<script setup lang="ts">
import { ArrowUp } from 'lucide-vue-next'
import type { SupportAction } from '~/composables/useSupport'
/** Canned lines keep an i18n key so they follow language switches; Boris's answers are kept as sent, like a transcript. */
interface Msg { role: 'you' | 'boris' | 'system'; text: string; key?: string; params?: Record<string, string>; tool?: string; actions?: SupportAction[]; confident?: boolean; done?: boolean }
const emit = defineEmits<{ handoff: [summary: string] }>()
const { t } = useI18n()
const orgPath = useOrgPath()
const orders = useOrders()
const msgs = useState<Msg[]>('support-boris', () => [{ role: 'boris', text: '', key: 'support.boris.greeting' }])
const text = ref('')
const thinking = ref(false)
const pendingRefund = ref<string | null>(null)
const scroller = ref<HTMLElement | null>(null)
const suggestions = computed(() => ['ticket', 'refund', 'stream', 'guest'].map((k) => t(`support.boris.suggestions.${k}`)))
const msgText = (m: Msg) => (m.key ? t(m.key, m.params ?? {}) : m.text)
const toEnd = () => nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' }))
const send = (q: string) => {
  if (!q.trim()) return
  msgs.value.push({ role: 'you', text: q }); text.value = ''; thinking.value = true; toEnd()
  setTimeout(() => { const r = answerSupport(q, orders.value); msgs.value.push({ role: 'boris', text: r.text, tool: r.tool, actions: r.actions, confident: r.confident }); thinking.value = false; toEnd() }, 700)
}
const act = (a: SupportAction, m: Msg) => {
  if (a.kind === 'link') return navigateTo(orgPath(a.to))
  if (a.kind === 'refund') { pendingRefund.value = a.orderId; toEnd(); return }
  const asked = msgs.value.filter((x) => x.role === 'you').map((x) => x.text)
  m.done = true
  emit('handoff', asked.length ? t('support.boris.handoff', { list: asked.join(' / ') }) : '')
}
const confirmRefund = () => {
  const o = orders.value.find((x) => x.id === pendingRefund.value)
  if (o) { o.status = 'refund-requested'; msgs.value.push({ role: 'system', text: '', key: 'support.boris.refundSent', params: { tier: o.tierName, id: o.id } }) }
  pendingRefund.value = null; toEnd()
}
</script>

<template>
  <div>
    <div ref="scroller" class="max-h-[min(30rem,60dvh)] min-h-[16rem] space-y-3 overflow-y-auto overscroll-contain pr-1" aria-live="polite">
      <div v-for="(m, i) in msgs" :key="i" class="flex" :class="m.role === 'you' ? 'justify-end' : ''">
        <div v-if="m.role === 'system'" class="w-full rounded-card bg-ok-tint p-3 text-sm text-ok">{{ msgText(m) }}</div>
        <div v-else class="min-w-0 max-w-[88%] rounded-panel px-4 py-3 text-[0.95rem] [overflow-wrap:anywhere]" :class="m.role === 'you' ? 'rounded-br-md bg-night text-white' : 'rounded-bl-md bg-tint'">
          <div v-if="m.role === 'boris'" class="mb-1.5 flex items-center gap-1.5"><BrandBoris :size="20" /><UiAiLabel /></div>
          <p>{{ msgText(m) }}</p>
          <p v-if="m.tool" class="mt-1.5 text-xs" :class="m.confident === false ? 'text-warn' : 'text-mute'">{{ m.tool }}</p>
          <div v-if="m.actions && !m.done" class="mt-3 flex flex-wrap gap-2"><button v-for="a in m.actions" :key="a.label" type="button" class="min-h-10 rounded-ctl px-4 py-2 text-sm font-semibold transition-colors" :class="a.kind === 'refund' ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'bg-surface text-ink ring-1 ring-line hover:bg-tint-2'" @click="act(a, m)">{{ a.label }}</button></div>
        </div>
      </div>
      <p v-if="thinking" class="flex items-center gap-2 text-sm text-mute"><BrandBoris :size="20" thinking /> {{ t('support.boris.thinking') }}</p>
    </div>
    <div v-if="pendingRefund" class="mt-4 rounded-card bg-surface p-4 ring-1 ring-brand" role="alertdialog" aria-labelledby="rf-h">
      <p id="rf-h" class="font-semibold">{{ t('support.boris.confirm.title') }}</p>
      <p class="mt-1 text-sm text-mute">{{ t('support.boris.confirm.body') }}</p>
      <div class="mt-3 flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:whitespace-normal"><UiAppButton @click="confirmRefund">{{ t('support.boris.confirm.yes') }}</UiAppButton><UiAppButton variant="soft" @click="pendingRefund = null">{{ t('support.boris.confirm.no') }}</UiAppButton></div>
    </div>
    <UiCollapse id="support-suggestions" :title="t('support.boris.suggested')" class="mt-4"><ul class="flex flex-wrap gap-2"><li v-for="s in suggestions" :key="s"><button type="button" class="min-h-10 rounded-ctl bg-surface px-3.5 py-2 text-left text-sm font-medium ring-1 ring-line hover:bg-tint-2 active:bg-tint-2" @click="send(s)">{{ s }}</button></li></ul></UiCollapse>
    <form class="mt-3 flex items-center gap-2 rounded-ctl bg-surface p-1.5 pl-4 border border-line field-draw" @submit.prevent="send(text)">
      <label for="sup" class="sr-only">{{ t('support.boris.messageLabel') }}</label>
      <input id="sup" v-model="text" class="field-bare min-w-0 flex-1 bg-transparent py-2 text-base sm:text-[0.95rem]" enterkeyhint="send" :placeholder="t('support.boris.placeholder')" autocomplete="off" />
      <button type="submit" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-on-brand hover:bg-brand-deep" :aria-label="t('support.send')"><ArrowUp class="h-4 w-4" aria-hidden /></button>
    </form>
  </div>
</template>
