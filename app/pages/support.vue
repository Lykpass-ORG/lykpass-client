<script setup lang="ts">
import { ChevronDown, Headset, MessageCircle, Search, ThumbsDown, ThumbsUp, X, Ticket, Users, RotateCcw, Radio, CreditCard, ShieldCheck } from 'lucide-vue-next'
import { faqs as faqList, faqTopics as faqTopicList, type FaqTopic } from '~/data/faq'

const { t } = useI18n()
useHead(() => ({ title: `${t('support.title')} · Lykpass` }))
const faqs = computed(() => faqList())
const faqTopics = computed(() => faqTopicList())
const q = ref('')
const topic = ref<FaqTopic | 'all'>('all')
const openQ = ref<string | null>(null)
const helpful = reactive<Record<string, 'yes' | 'no'>>({})
const flags = useAiFlags()
const chat = ref<'boris' | 'agent' | null>(null)
const summary = ref('')
const chatEl = ref<HTMLElement | null>(null)
const icons: Record<FaqTopic, typeof Ticket> = { tickets: Ticket, group: Users, refunds: RotateCcw, online: Radio, payments: CreditCard, privacy: ShieldCheck }
const shown = computed(() => {
  const s = q.value.trim().toLowerCase()
  return faqs.value.filter((f) => (topic.value === 'all' || f.topic === topic.value) && (!s || f.q.toLowerCase().includes(s) || f.a.toLowerCase().includes(s)))
})
const openChat = (c: 'boris' | 'agent') => { chat.value = c === 'boris' && !flags.value.support ? 'agent' : c; nextTick(() => chatEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }
const handoff = (s: string) => { summary.value = s; openChat('agent') }
</script>

<template>
  <div class="mx-auto max-w-4xl px-5 pt-10 sm:px-8">
    <header>
      <h1 class="border-b-2 border-ink pb-4 font-display text-4xl font-semibold sm:text-5xl">{{ t('support.hero.title') }}</h1>
      <p class="mt-3 max-w-xl text-mute">{{ t('support.hero.body') }}</p>
      <div class="relative mt-6 flex max-w-xl items-center rounded-card bg-surface ring-1 ring-line focus-within:ring-2 focus-within:ring-ink">
        <Search class="pointer-events-none absolute left-4 h-[1.125rem] w-[1.125rem] text-mute" :stroke-width="1.5" aria-hidden />
        <label for="faq-q" class="sr-only">{{ t('support.search.label') }}</label>
        <input id="faq-q" v-model="q" type="search" autocomplete="off" :placeholder="t('support.search.placeholder')" class="field-bare w-full rounded-ctl bg-transparent py-3.5 pl-11 pr-12" />
        <button v-if="q" type="button" class="absolute right-3 grid h-8 w-8 place-items-center rounded-full hover:bg-tint" :aria-label="t('support.search.clear')" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
      </div>
    </header>

    <section class="mt-10" :aria-label="t('support.topics')">
      <ul class="grid gap-3 min-[26rem]:grid-cols-2 sm:grid-cols-3">
        <li v-for="tp in faqTopics" :key="tp.key">
          <button type="button" class="flex h-full w-full items-start gap-3 rounded-card p-4 text-left ring-1 transition-colors duration-150" :class="topic === tp.key ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-line hover:bg-tint'" :aria-pressed="topic === tp.key" @click="topic = topic === tp.key ? 'all' : tp.key">
            <component :is="icons[tp.key]" class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0" :class="topic === tp.key ? 'opacity-80' : 'text-mute'" :stroke-width="1.5" aria-hidden />
            <span class="min-w-0 hyphens-auto break-words"><span class="block font-medium leading-tight">{{ tp.label }}</span><span class="mt-0.5 block text-xs" :class="topic === tp.key ? 'opacity-70' : 'text-mute'">{{ tp.blurb }}</span></span>
          </button>
        </li>
      </ul>
    </section>

    <section class="mt-10" aria-labelledby="faq-h">
      <div class="flex items-end justify-between gap-4 border-t-2 border-ink pt-4"><h2 id="faq-h" class="font-display text-3xl font-semibold">{{ topic === 'all' ? t('support.faqTitle') : faqTopics.find((x) => x.key === topic)?.label }}</h2><button v-if="topic !== 'all' || q" type="button" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="topic = 'all'; q = ''">{{ t('support.showAll') }}</button></div>
      <ul v-if="shown.length" class="mt-4">
        <li v-for="(f, i) in shown" :key="f.id" :class="i ? 'border-t border-line' : ''">
          <h3 class="font-sans text-base tracking-normal"><button type="button" class="flex w-full items-center justify-between gap-4 py-4 text-left font-medium transition-colors hover:text-brand-ink" :aria-expanded="openQ === f.id" :aria-controls="`a-${i}`" @click="openQ = openQ === f.id ? null : f.id">{{ f.q }}<ChevronDown class="h-4 w-4 shrink-0 text-mute transition-transform duration-300" :class="openQ === f.id ? 'rotate-180' : ''" aria-hidden /></button></h3>
          <div :id="`a-${i}`" class="grid transition-[grid-template-rows] duration-300 ease-expo" :class="openQ === f.id ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
            <div class="overflow-hidden" :inert="openQ !== f.id">
              <div class="pb-5"><p class="max-w-prose leading-relaxed text-ink-2">{{ f.a }}</p>
                <div class="mt-4 flex flex-wrap items-center gap-3 text-sm"><span class="text-mute">{{ t('support.helpful.ask') }}</span>
                  <template v-if="!helpful[f.id]"><button type="button" class="inline-flex items-center gap-1.5 rounded-tag bg-tint px-3.5 py-1.5 font-semibold hover:bg-tint-2" @click="helpful[f.id] = 'yes'"><ThumbsUp class="h-3.5 w-3.5" aria-hidden /> {{ t('support.helpful.yes') }}</button><button type="button" class="inline-flex items-center gap-1.5 rounded-tag bg-tint px-3.5 py-1.5 font-semibold hover:bg-tint-2" @click="helpful[f.id] = 'no'"><ThumbsDown class="h-3.5 w-3.5" aria-hidden /> {{ t('support.helpful.no') }}</button></template>
                  <span v-else-if="helpful[f.id] === 'yes'" class="text-ok">{{ t('support.helpful.glad') }}</span>
                  <i18n-t v-else keypath="support.helpful.sorry" tag="span" scope="global" class="flex flex-wrap items-center gap-2 text-mute"><template #boris><button type="button" class="font-medium text-brand-ink underline underline-offset-4" @click="openChat('boris')">{{ t('support.helpful.askBoris') }}</button></template><template #agent><button type="button" class="font-medium text-brand-ink underline underline-offset-4" @click="openChat('agent')">{{ t('support.helpful.chatAgent') }}</button></template></i18n-t>
                </div>
              </div>
            </div>
          </div>
        </li>
      </ul>
      <div v-else class="mt-4 rounded-panel bg-tint p-10 text-center"><p class="font-display text-xl font-semibold">{{ t('support.noMatch.title', { q }) }}</p><p class="mt-1 text-sm text-mute">{{ t('support.noMatch.body') }}</p></div>
    </section>

    <section class="mt-12" aria-labelledby="more-h">
      <h2 id="more-h" class="px-1 font-display text-2xl font-semibold">{{ t('support.more.title') }}</h2>
      <p class="mt-1 px-1 text-mute">{{ t('support.more.body') }}</p>
      <div class="mt-4 grid gap-4 sm:grid-cols-2">
        <button type="button" class="flex items-start gap-4 rounded-panel bg-surface p-5 text-left ring-1 transition-[color,background-color,border-color,opacity,transform] hover:shadow-soft" :class="chat === 'boris' ? 'ring-2 ring-brand' : 'ring-line'" @click="openChat('boris')">
          <span class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-tint"><BrandBoris :size="36" /></span>
          <span><span class="flex items-center gap-2 font-display text-lg font-semibold">{{ t('support.more.boris.title') }} <UiAiLabel /><span v-if="!flags.support" class="rounded-tag bg-warn-tint px-2 py-0.5 text-xs font-semibold text-warn">{{ t('support.more.boris.paused') }}</span></span><span class="mt-1 block text-sm text-mute">{{ flags.support ? '' : `${t('support.more.boris.off')} ` }}{{ t('support.more.boris.body') }}</span></span>
        </button>
        <button type="button" class="flex items-start gap-4 rounded-panel bg-surface p-5 text-left ring-1 transition-[color,background-color,border-color,opacity,transform] hover:shadow-soft" :class="chat === 'agent' ? 'ring-2 ring-brand' : 'ring-line'" @click="openChat('agent')">
          <span class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-night text-white"><Headset class="h-5 w-5" aria-hidden /></span>
          <span><span class="block font-display text-lg font-semibold">{{ t('support.more.agent.title') }}</span><span class="mt-1 block text-sm text-mute">{{ t('support.more.agent.body') }}</span></span>
        </button>
      </div>

      <div ref="chatEl" class="scroll-mt-24">
        <Transition name="fwd" mode="out-in">
          <div v-if="chat" :key="chat" class="mt-6 rounded-panel bg-tint p-4 sm:p-6">
            <div role="tablist" :aria-label="t('support.channel')" class="mb-4 inline-flex rounded-full bg-surface p-1 ring-1 ring-line">
              <button type="button" role="tab" :aria-selected="chat === 'boris'" class="inline-flex items-center gap-2 rounded-ctl px-4 py-2 text-sm font-semibold transition-[color,background-color,border-color,opacity,transform]" :class="chat === 'boris' ? 'bg-pick text-on-pick' : 'text-mute'" @click="chat = 'boris'"><MessageCircle class="h-4 w-4" aria-hidden /> {{ t('support.tabBoris') }}</button>
              <button type="button" role="tab" :aria-selected="chat === 'agent'" class="inline-flex items-center gap-2 rounded-ctl px-4 py-2 text-sm font-semibold transition-[color,background-color,border-color,opacity,transform]" :class="chat === 'agent' ? 'bg-pick text-on-pick' : 'text-mute'" @click="chat = 'agent'"><Headset class="h-4 w-4" aria-hidden /> {{ t('support.tabAgent') }}</button>
            </div>
            <SupportBorisChat v-if="chat === 'boris' && flags.support" @handoff="handoff" />
            <SupportAgentChat v-else :summary="summary" />
          </div>
        </Transition>
      </div>
    </section>
  </div>
</template>
