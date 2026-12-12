<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import type { SupportAction } from '~/composables/useSupport'
/** Canned lines keep an i18n key so they follow language switches; Boris's answers are kept as sent, like a transcript. */
interface Msg { role: 'you' | 'boris' | 'system'; text: string; key?: string; params?: Record<string, string>; tool?: string; actions?: SupportAction[]; confident?: boolean; done?: boolean }
/** `full`: the chat fills the phone's screen, so the conversation takes the height that is left. */
const props = defineProps<{ full?: boolean; keyboard?: boolean }>()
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
// Questions to start with, until the first one is asked.
const fresh = computed(() => !thinking.value && !msgs.value.some((m) => m.role === 'you'))
const toEnd = () => nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' }))
const send = (q: string) => {
  if (!q.trim() || thinking.value) return
  msgs.value.push({ role: 'you', text: q.trim() }); text.value = ''; thinking.value = true; toEnd()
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
// Coming back to a conversation, or the keyboard taking half the screen: the last message stays in view.
onMounted(() => { if (!fresh.value) toEnd() })
watch(() => props.keyboard, () => { if (!fresh.value) toEnd() })
</script>

<template>
  <div class="flex flex-col" :class="full ? 'min-h-0 flex-1' : ''">
    <div ref="scroller" class="flex flex-col gap-3 overflow-y-auto overscroll-contain" :class="full ? 'min-h-0 flex-1 px-4 py-5' : 'max-h-[min(32rem,60dvh)] min-h-[16rem] pr-1'" aria-live="polite">
      <div class="flex items-center gap-3 pb-1">
        <BrandBoris :size="40" :thinking="thinking" />
        <div class="min-w-0"><p class="font-display text-xl font-semibold leading-tight">Boris</p><p class="text-sm text-mute">{{ t('site.aiLabel') }}</p></div>
      </div>
      <template v-for="(m, i) in msgs" :key="i">
        <p v-if="m.role === 'system'" class="rounded-card bg-ok-tint p-3 text-sm text-ok">{{ msgText(m) }}</p>
        <div v-else class="max-w-[88%] rounded-card px-4 py-3 text-base leading-relaxed [overflow-wrap:anywhere] sm:text-[0.95rem]" :class="m.role === 'you' ? 'self-end rounded-br-tag bg-pick text-on-pick' : 'self-start rounded-bl-tag bg-surface ring-1 ring-line'">
          <p>{{ msgText(m) }}</p>
          <p v-if="m.tool" class="mt-1.5 text-xs" :class="m.confident === false ? 'text-warn' : 'text-mute'">{{ m.tool }}</p>
          <div v-if="m.actions && !m.done" class="mt-3 flex flex-wrap gap-2"><button v-for="a in m.actions" :key="a.label" type="button" class="min-h-11 rounded-ctl px-4 py-2 text-left text-sm font-semibold transition-colors sm:min-h-10" :class="a.kind === 'refund' ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'bg-tint text-ink hover:bg-tint-2 active:bg-tint-2'" @click="act(a, m)">{{ a.label }}</button></div>
        </div>
      </template>
      <div v-if="thinking" class="inline-flex gap-1 self-start rounded-card rounded-bl-tag bg-surface px-4 py-4 ring-1 ring-line" role="status"><span class="sr-only">{{ t('support.boris.thinking') }}</span><span v-for="i in 3" :key="i" class="typing-dot h-1.5 w-1.5 rounded-full bg-mute" :style="{ animationDelay: `${i * 0.15}s` }" aria-hidden="true" /></div>
      <section v-if="fresh" class="mt-auto pt-3" aria-labelledby="sup-sugg">
        <h3 id="sup-sugg" class="font-sans text-sm font-medium tracking-normal text-mute">{{ t('support.boris.suggested') }}</h3>
        <ul class="mt-2 divide-y divide-line overflow-hidden rounded-card bg-surface ring-1 ring-line">
          <li v-for="s in suggestions" :key="s"><button type="button" class="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left font-medium hover:bg-tint active:bg-tint sm:text-[0.95rem]" @click="send(s)">{{ s }}<ArrowRight class="h-4 w-4 shrink-0 text-mute" aria-hidden /></button></li>
        </ul>
      </section>
    </div>

    <div class="shrink-0" :class="full ? ['border-t border-line px-3 pt-2.5', keyboard ? 'pb-2.5' : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'] : 'mt-4'">
      <div v-if="pendingRefund" class="mb-3 rounded-card bg-surface p-4 ring-1 ring-brand" role="alertdialog" aria-labelledby="rf-h">
        <p id="rf-h" class="font-semibold">{{ t('support.boris.confirm.title') }}</p>
        <p class="mt-1 text-sm text-mute">{{ t('support.boris.confirm.body') }}</p>
        <div class="mt-3 flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:whitespace-normal"><UiAppButton @click="confirmRefund">{{ t('support.boris.confirm.yes') }}</UiAppButton><UiAppButton variant="soft" @click="pendingRefund = null">{{ t('support.boris.confirm.no') }}</UiAppButton></div>
      </div>
      <SupportComposer id="sup-in" v-model="text" :label="t('support.boris.messageLabel')" :busy="thinking" @send="send(text)" />
    </div>
  </div>
</template>
