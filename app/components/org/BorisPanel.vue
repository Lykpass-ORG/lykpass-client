<script setup lang="ts">
import { ArrowRight, ArrowUp, Eraser, RefreshCw, X } from 'lucide-vue-next'
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const orgPath = useOrgPath()
const msgs = useBorisChat()
const flags = useAiFlags()
const pending = useBorisPending()
const facts = useBorisFacts()
const org = useOrganizer()
const route = useRoute()
const text = ref('')
const busy = ref(false)
const failed = ref<string | null>(null)
const scroller = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)

const chips = computed(() => {
  const p = orgRel(route.path)
  const keys = p.startsWith('/organizer/attendees') ? ['findAda', 'createGuestList', 'groupTickets', 'showUp']
    : p.startsWith('/organizer/new') ? ['charge', 'howGroups', 'createEvent']
      : p.startsWith('/organizer/marketing') ? ['draftCampaign', 'bestTier', 'soldOut']
        : p.startsWith('/organizer/stream') ? ['setUpStream', 'openStream']
          : ['sales', 'bestTier', 'sellOut', 'createGuestList']
  return keys.map((k) => t(`org.boris.chips.${k}`))
})
// Questions to start with: part of the conversation, so they never take its room. Clearing brings them back.
const fresh = computed(() => flags.value.organizer && !busy.value && !msgs.value.some((m) => m.role === 'you'))
const grow = () => { const el = input.value; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 130)}px` }
const toEnd = () => nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' }))
const ask = async (v: string) => {
  busy.value = true; failed.value = null; toEnd()
  try {
    // Offline or an API error must never strand the user: say so and keep the dashboard usable.
    const [found] = await Promise.all([facts(v), new Promise((done) => setTimeout(done, 400))])
    msgs.value.push({ id: nextMsgId(), role: 'boris', ...answerOrganizer(v, found, org.value.guests) })
  } catch {
    failed.value = v
  }
  busy.value = false; toEnd()
}
const send = (q: string) => {
  const v = q.trim()
  if (!v || busy.value || !flags.value.organizer) return
  msgs.value.push({ id: nextMsgId(), role: 'you', text: v })
  text.value = ''; nextTick(grow)
  void ask(v)
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text.value) } }
const clear = () => { msgs.value = [borisWelcome()]; failed.value = null }
const go = (to: string) => { navigateTo(orgPath(to)); emit('close') }
onMounted(() => {
  if (!fresh.value) toEnd()
  if (pending.value) { const q = pending.value; pending.value = ''; send(q) }
  // On a phone the keyboard would cover half of it straight away.
  else if (matchMedia('(pointer: fine)').matches) setTimeout(() => input.value?.focus(), 380)
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col overflow-hidden bg-surface">
    <header class="flex shrink-0 items-center gap-3 px-4 pb-3 pt-4 max-sm:gap-2 max-sm:pr-2.5">
      <div class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tint"><BrandBoris :size="34" :thinking="busy" title="Boris" /></div>
      <div class="min-w-0 flex-1">
        <h2 class="font-display text-lg font-semibold leading-tight">Boris</h2>
        <p class="flex items-center gap-1.5 text-xs text-mute"><i class="h-1.5 w-1.5 shrink-0 rounded-full bg-ok shadow-[0_0_0_3px_color-mix(in_srgb,var(--ok)_20%,transparent)]" /> {{ t('org.boris.status') }}</p>
      </div>
      <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint sm:h-9 sm:w-9" :aria-label="t('org.boris.clear')" :title="t('org.boris.clear')" @click="clear"><Eraser class="h-4 w-4" aria-hidden /></button>
      <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint sm:h-9 sm:w-9" :aria-label="t('org.boris.close')" @click="emit('close')"><X class="h-[1.1rem] w-[1.1rem]" aria-hidden /></button>
    </header>

    <div v-if="!flags.organizer" class="mx-4 mb-2 rounded-card bg-warn-tint p-3 text-sm text-warn" role="status">{{ t('org.boris.off') }}</div>
    <div ref="scroller" class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-4 pt-1" aria-live="polite">
      <div v-for="m in msgs" :key="m.id" class="flex" :class="m.role === 'you' ? 'justify-end' : ''">
        <div class="dash-in min-w-0 max-w-[90%] rounded-card px-4 py-3 text-[0.93rem] leading-relaxed [overflow-wrap:anywhere]" :class="m.role === 'you' ? 'rounded-br-tag bg-pick text-on-pick' : 'rounded-bl-tag bg-grp'">
          <p>{{ m.key ? t(m.key) : m.text }}</p>
          <p v-if="m.basis" class="mt-1.5 text-[0.72rem] text-mute">{{ t('org.boris.basedOn', { basis: m.basis }) }}</p>
          <div v-if="m.actions?.length" class="mt-2.5 flex flex-wrap gap-2"><button v-for="a in m.actions" :key="a.to" type="button" class="rounded-tag bg-surface px-3.5 py-1.5 text-sm font-medium text-ink ring-1 ring-line hover:bg-tint active:bg-tint max-sm:min-h-10" @click="go(a.to)">{{ t(a.label) }}</button></div>
        </div>
      </div>
      <div v-if="busy" class="flex"><div class="inline-flex gap-1 rounded-card rounded-bl-tag bg-grp px-4 py-3.5" :aria-label="t('org.boris.thinking')"><span v-for="i in 3" :key="i" class="typing-dot h-1.5 w-1.5 rounded-full bg-mute" :style="{ animationDelay: `${i * 0.15}s` }" /></div></div>
      <div v-if="failed" class="rounded-card bg-warn-tint p-3.5 text-sm text-warn" role="alert">
        <p class="font-semibold">{{ t('org.boris.failTitle') }}</p>
        <p class="mt-0.5">{{ t('org.boris.failText') }}</p>
        <button type="button" class="mt-2 inline-flex min-h-10 items-center gap-1.5 font-semibold underline" @click="ask(failed!)"><RefreshCw class="h-3.5 w-3.5" aria-hidden /> {{ t('org.boris.retry') }}</button>
      </div>
      <section v-if="fresh" class="mt-auto pt-3" aria-labelledby="boris-sugg">
        <h3 id="boris-sugg" class="font-sans text-sm font-medium tracking-normal text-mute">{{ t('org.boris.suggestions') }}</h3>
        <ul class="mt-2 divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-line">
          <li v-for="c in chips" :key="c"><button type="button" class="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-[0.95rem] font-medium leading-snug hover:bg-tint active:bg-tint" @click="send(c)">{{ c }}<ArrowRight class="h-4 w-4 shrink-0 text-mute" aria-hidden /></button></li>
        </ul>
      </section>
    </div>

    <div class="shrink-0 border-t border-sep px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <form class="boris-composer" :data-busy="busy || undefined" @submit.prevent="send(text)">
        <div class="flex items-end gap-2 p-1.5 pl-4">
          <label for="boris-in" class="sr-only">{{ t('org.boris.ask') }}</label>
          <textarea id="boris-in" ref="input" v-model="text" rows="1" enterkeyhint="send" class="field-bare max-h-[130px] min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base sm:py-2.5 sm:text-[0.95rem]" :placeholder="t('org.boris.placeholder')" :disabled="!flags.organizer" @input="grow" @keydown="onKey" />
          <button type="submit" class="grid h-11 w-11 shrink-0 place-items-center rounded-ctl transition-colors" :class="text.trim() && !busy ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'bg-line text-mute'" :disabled="!text.trim() || busy" :aria-label="t('org.boris.send')"><ArrowUp class="h-5 w-5" aria-hidden /></button>
        </div>
      </form>
      <p class="mt-2 px-2 text-center text-[0.7rem] text-mute">{{ t('org.boris.disclaimer') }}</p>
    </div>
  </div>
</template>
