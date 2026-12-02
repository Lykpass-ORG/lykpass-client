<script setup lang="ts">
import { ChevronDown, Headset, MessageCircle, Search, ThumbsDown, ThumbsUp, X, Ticket, Users, RotateCcw, Radio, CreditCard, ShieldCheck } from 'lucide-vue-next'
import { faqs, faqTopics, type FaqTopic } from '~/data/faq'

useHead({ title: 'Help and support · Lykpass' })
const q = ref('')
const topic = ref<FaqTopic | 'all'>('all')
const openQ = ref<string | null>(null)
const helpful = reactive<Record<string, 'yes' | 'no'>>({})
const flags = useAiFlags()
const chat = ref<'boron' | 'agent' | null>(null)
const summary = ref('')
const chatEl = ref<HTMLElement | null>(null)
const icons: Record<FaqTopic, typeof Ticket> = { tickets: Ticket, group: Users, refunds: RotateCcw, online: Radio, payments: CreditCard, privacy: ShieldCheck }
const shown = computed(() => {
  const s = q.value.trim().toLowerCase()
  return faqs.filter((f) => (topic.value === 'all' || f.topic === topic.value) && (!s || f.q.toLowerCase().includes(s) || f.a.toLowerCase().includes(s)))
})
const openChat = (c: 'boron' | 'agent') => { chat.value = c === 'boron' && !flags.value.support ? 'agent' : c; nextTick(() => chatEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }
const handoff = (s: string) => { summary.value = s; openChat('agent') }
</script>

<template>
  <div class="mx-auto max-w-4xl px-5 pt-10 sm:px-8">
    <header class="text-center">
      <h1 class="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">How can we help?</h1>
      <p class="mx-auto mt-2 max-w-xl text-mute">Most answers are below. If not, chat with Boron for instant help, or with a person on the support team.</p>
      <div class="relative mx-auto mt-6 flex max-w-xl items-center rounded-full bg-surface shadow-soft ring-1 ring-line focus-within:ring-2 focus-within:ring-brand">
        <Search class="pointer-events-none absolute left-5 h-5 w-5 text-mute" aria-hidden />
        <label for="faq-q" class="sr-only">Search help articles</label>
        <input id="faq-q" v-model="q" type="search" autocomplete="off" placeholder="Search: refund, group ticket, join stream…" class="field-bare w-full rounded-full bg-transparent py-4 pl-[3.25rem] pr-12" />
        <button v-if="q" type="button" class="absolute right-3 grid h-8 w-8 place-items-center rounded-full hover:bg-tint" aria-label="Clear search" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
      </div>
    </header>

    <section class="mt-10" aria-label="Topics">
      <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <li v-for="t in faqTopics" :key="t.key">
          <button type="button" class="flex h-full w-full items-start gap-3 rounded-[20px] p-4 text-left ring-1 transition-all" :class="topic === t.key ? 'bg-night text-white ring-night' : 'bg-surface ring-line hover:-translate-y-0.5 hover:shadow-soft'" :aria-pressed="topic === t.key" @click="topic = topic === t.key ? 'all' : t.key">
            <span class="grid h-9 w-9 shrink-0 place-items-center rounded-[11px]" :class="topic === t.key ? 'bg-white/15' : 'bg-tint text-brand-ink'"><component :is="icons[t.key]" class="h-[1.1rem] w-[1.1rem]" aria-hidden /></span>
            <span class="min-w-0"><span class="block font-semibold leading-tight">{{ t.label }}</span><span class="mt-0.5 block text-xs" :class="topic === t.key ? 'text-white/70' : 'text-mute'">{{ t.blurb }}</span></span>
          </button>
        </li>
      </ul>
    </section>

    <section class="mt-10" aria-labelledby="faq-h">
      <div class="flex items-end justify-between px-1"><h2 id="faq-h" class="font-display text-2xl font-bold">{{ topic === 'all' ? 'Frequently asked questions' : faqTopics.find((t) => t.key === topic)?.label }}</h2><button v-if="topic !== 'all' || q" type="button" class="text-sm font-semibold text-brand-ink hover:underline" @click="topic = 'all'; q = ''">Show all</button></div>
      <ul v-if="shown.length" class="mt-4 overflow-hidden rounded-[24px] bg-surface ring-1 ring-line">
        <li v-for="(f, i) in shown" :key="f.q" :class="i ? 'border-t border-line' : ''">
          <h3 class="font-sans text-base tracking-normal"><button type="button" class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold transition-colors hover:bg-tint/50" :aria-expanded="openQ === f.q" :aria-controls="`a-${i}`" @click="openQ = openQ === f.q ? null : f.q">{{ f.q }}<ChevronDown class="h-4 w-4 shrink-0 text-mute transition-transform duration-300" :class="openQ === f.q ? 'rotate-180' : ''" aria-hidden /></button></h3>
          <div :id="`a-${i}`" class="grid transition-[grid-template-rows] duration-300 ease-expo" :class="openQ === f.q ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
            <div class="overflow-hidden" :inert="openQ !== f.q">
              <div class="px-5 pb-5"><p class="max-w-prose leading-relaxed text-ink-2">{{ f.a }}</p>
                <div class="mt-4 flex flex-wrap items-center gap-3 text-sm"><span class="text-mute">Did this help?</span>
                  <template v-if="!helpful[f.q]"><button type="button" class="inline-flex items-center gap-1.5 rounded-full bg-tint px-3.5 py-1.5 font-semibold hover:bg-tint-2" @click="helpful[f.q] = 'yes'"><ThumbsUp class="h-3.5 w-3.5" aria-hidden /> Yes</button><button type="button" class="inline-flex items-center gap-1.5 rounded-full bg-tint px-3.5 py-1.5 font-semibold hover:bg-tint-2" @click="helpful[f.q] = 'no'"><ThumbsDown class="h-3.5 w-3.5" aria-hidden /> No</button></template>
                  <span v-else-if="helpful[f.q] === 'yes'" class="text-ok">Glad it helped.</span>
                  <span v-else class="flex flex-wrap items-center gap-2 text-mute">Sorry. <button type="button" class="font-semibold text-brand-ink underline" @click="openChat('boron')">Ask Boron</button> or <button type="button" class="font-semibold text-brand-ink underline" @click="openChat('agent')">chat with an agent</button>.</span>
                </div>
              </div>
            </div>
          </div>
        </li>
      </ul>
      <div v-else class="mt-4 rounded-[24px] bg-tint p-10 text-center"><p class="font-display text-xl font-bold">Nothing matches “{{ q }}”</p><p class="mt-1 text-sm text-mute">Try different words, or ask us directly below.</p></div>
    </section>

    <section class="mt-12" aria-labelledby="more-h">
      <h2 id="more-h" class="px-1 font-display text-2xl font-bold">Still need help?</h2>
      <p class="mt-1 px-1 text-mute">Choose how you'd like to talk to us.</p>
      <div class="mt-4 grid gap-4 sm:grid-cols-2">
        <button type="button" class="flex items-start gap-4 rounded-[24px] bg-surface p-5 text-left ring-1 transition-all hover:-translate-y-0.5 hover:shadow-soft" :class="chat === 'boron' ? 'ring-2 ring-brand' : 'ring-line'" @click="openChat('boron')">
          <span class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-tint"><BrandBoron :size="36" /></span>
          <span><span class="flex items-center gap-2 font-display text-lg font-bold">Chat with Boron <UiAiLabel /><span v-if="!flags.support" class="rounded-full bg-warn-tint px-2 py-0.5 text-xs font-semibold text-warn">Paused</span></span><span class="mt-1 block text-sm text-mute">{{ flags.support ? '' : 'Switched off for now, so we\'ll connect you with an agent. ' }}Instant. Checks your own orders, explains refund policy, helps with transfers and joining online events. Hands over to a person when it isn't sure.</span></span>
        </button>
        <button type="button" class="flex items-start gap-4 rounded-[24px] bg-surface p-5 text-left ring-1 transition-all hover:-translate-y-0.5 hover:shadow-soft" :class="chat === 'agent' ? 'ring-2 ring-brand' : 'ring-line'" @click="openChat('agent')">
          <span class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-night text-white"><Headset class="h-5 w-5" aria-hidden /></span>
          <span><span class="block font-display text-lg font-bold">Chat with an agent</span><span class="mt-1 block text-sm text-mute">A person on the support team. Best for refunds, money questions and anything Boron couldn't solve. Your chat with Boron can be attached.</span></span>
        </button>
      </div>

      <div ref="chatEl" class="scroll-mt-24">
        <Transition name="fwd" mode="out-in">
          <div v-if="chat" :key="chat" class="mt-6 rounded-[28px] bg-tint p-4 sm:p-6">
            <div role="tablist" aria-label="Support channel" class="mb-4 inline-flex rounded-full bg-surface p-1 ring-1 ring-line">
              <button type="button" role="tab" :aria-selected="chat === 'boron'" class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all" :class="chat === 'boron' ? 'bg-night text-white' : 'text-mute'" @click="chat = 'boron'"><MessageCircle class="h-4 w-4" aria-hidden /> Boron</button>
              <button type="button" role="tab" :aria-selected="chat === 'agent'" class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all" :class="chat === 'agent' ? 'bg-night text-white' : 'text-mute'" @click="chat = 'agent'"><Headset class="h-4 w-4" aria-hidden /> Agent</button>
            </div>
            <SupportBoronChat v-if="chat === 'boron' && flags.support" @handoff="handoff" />
            <SupportAgentChat v-else :summary="summary" />
          </div>
        </Transition>
      </div>
    </section>
  </div>
</template>
