<script setup lang="ts">
import { ChevronDown, ChevronRight, CircleHelp, Headset, LoaderCircle, Search, X, Ticket, Users, RotateCcw, Radio, CreditCard, ShieldCheck } from 'lucide-vue-next'
import type { ApiHelpArticleStats } from '~/utils/api'

const { t } = useI18n()
useHead(() => ({ title: `${t('support.title')} · Lykpass` }))
// Topics and articles come from the API (cached there), rendered on the server for the first visit.
const { data: center, status, refresh } = await useHelpCenter()
const { isAdmin } = useAuth()
const topics = computed(() => center.value?.topics ?? [])
const articles = computed(() => center.value?.articles ?? [])
const finder = useHelpSearch()
const { q, searching, failed: searchFailed } = finder
const topic = ref<string>('all')
const openQ = ref<string | null>(null)
const flags = useAiFlags()
const summary = ref('')
const chatEl = ref<HTMLElement | null>(null)
const adminEl = ref<{ byKey: Record<string, ApiHelpArticleStats> } | null>(null)
const icons: Record<string, typeof Ticket> = { tickets: Ticket, group: Users, refunds: RotateCcw, online: Radio, payments: CreditCard, privacy: ShieldCheck }
// What the API found for the words typed, else every article; a topic narrows either.
const shown = computed(() => (finder.results.value ?? articles.value).filter((f) => topic.value === 'all' || f.topic === topic.value))
// A topic that is gone (switched off by an editor) shows everything instead of an empty list.
watch(topics, (list) => { if (topic.value !== 'all' && !list.some((x) => x.key === topic.value)) topic.value = 'all' })
/*
 * The open chat is in the address (?chat=boris), so on a phone, where it takes the whole screen, going back
 * closes it instead of leaving the page. Opening adds a step to go back to; switching between the two does not.
 */
const route = useRoute()
const router = useRouter()
let opened = false
const chat = computed<'boris' | 'agent' | null>({
  get: () => (route.query.chat === 'boris' ? (flags.value.support ? 'boris' : 'agent') : route.query.chat === 'agent' ? 'agent' : null),
  set: (c) => {
    const { chat: now, ...rest } = route.query
    if (!c) { if (opened) router.back(); else if (now) void router.replace({ query: rest }); return }
    if (now) void router.replace({ query: { ...rest, chat: c } })
    else { opened = true; void router.push({ query: { ...rest, chat: c } }) }
  },
})
// On wider screens it is a panel in the page: bring it into view once it is there.
const toChat = () => { if (chat.value && matchMedia('(min-width: 640px)').matches) chatEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
watch(chat, (c, was) => { if (!c) opened = false; else if (!was) setTimeout(toChat, 80) })
onMounted(() => setTimeout(toChat, 80))
const openChat = (c: 'boris' | 'agent') => { if (chat.value) toChat(); chat.value = c }
const ways = computed(() => [
  { id: 'boris' as const, title: t('support.more.boris.title'), short: t('support.more.boris.short'), body: t('support.more.boris.body') },
  { id: 'agent' as const, title: t('support.more.agent.title'), short: t('support.more.agent.short'), body: t('support.more.agent.body') },
])
const handoff = (s: string) => { summary.value = s; openChat('agent') }
const openArticle = (key: string) => {
  topic.value = 'all'; q.value = ''; openQ.value = key
  nextTick(() => document.getElementById(`h-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
}
const statsOf = (key: string) => (isAdmin.value ? adminEl.value?.byKey[key] : undefined)
</script>

<template>
  <div class="mx-auto max-w-4xl px-5 pt-8 sm:px-8 sm:pt-10">
    <header>
      <h1 class="border-b-2 border-ink pb-4 font-display text-4xl font-semibold sm:text-5xl">{{ t('support.hero.title') }}</h1>
      <p class="mt-3 max-w-xl text-mute">{{ t('support.hero.body') }}</p>
      <div class="relative mt-5 flex max-w-xl items-center sm:mt-6 rounded-card bg-surface border border-line field-draw">
        <LoaderCircle v-if="searching" class="pointer-events-none absolute left-4 h-[1.125rem] w-[1.125rem] animate-spin text-mute" :stroke-width="1.5" aria-hidden />
        <Search v-else class="pointer-events-none absolute left-4 h-[1.125rem] w-[1.125rem] text-mute" :stroke-width="1.5" aria-hidden />
        <label for="faq-q" class="sr-only">{{ t('support.search.label') }}</label>
        <input id="faq-q" v-model="q" type="search" autocomplete="off" autocapitalize="off" enterkeyhint="search" maxlength="100" :placeholder="t('support.search.placeholder')" class="field-bare w-full min-w-0 text-ellipsis rounded-ctl bg-transparent py-3.5 pl-11 pr-12 [&::-webkit-search-cancel-button]:hidden" />
        <button v-if="q" type="button" class="absolute right-1.5 grid h-10 w-10 place-items-center rounded-full hover:bg-tint active:bg-tint sm:right-3 sm:h-8 sm:w-8" :aria-label="t('support.search.clear')" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
      </div>
      <!-- Phones: someone to ask without scrolling past every article first. -->
      <div class="mt-3 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-2.5 sm:hidden">
        <button type="button" class="flex min-h-12 min-w-0 items-center justify-center gap-2.5 rounded-ctl bg-tint px-3 py-2 font-medium leading-tight active:bg-tint-2" @click="openChat('boris')"><BrandBoris :size="24" /><span class="min-w-0 text-balance">{{ t('support.helpful.askBoris') }}</span></button>
        <button type="button" class="flex min-h-12 min-w-0 items-center justify-center gap-2.5 rounded-ctl bg-tint px-3 py-2 font-medium leading-tight active:bg-tint-2" @click="openChat('agent')"><Headset class="h-5 w-5 shrink-0" :stroke-width="1.5" aria-hidden />{{ t('support.tabAgent') }}</button>
      </div>
    </header>

    <section v-if="topics.length" class="mt-8 sm:mt-10" :aria-label="t('support.topics')">
      <ul class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        <li v-for="tp in topics" :key="tp.key">
          <button type="button" class="flex h-full w-full items-start gap-3 rounded-card p-4 text-left max-sm:flex-col max-sm:gap-2 max-sm:px-3 max-sm:py-3 max-[22.4rem]:px-2 ring-1 transition-colors duration-150" :class="topic === tp.key ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-line hover:bg-tint'" :aria-pressed="topic === tp.key" @click="topic = topic === tp.key ? 'all' : tp.key">
            <component :is="icons[tp.key] ?? CircleHelp" class="h-[1.125rem] w-[1.125rem] shrink-0 sm:mt-0.5" :class="topic === tp.key ? 'opacity-80' : 'text-mute'" :stroke-width="1.5" aria-hidden />
            <span class="min-w-0 max-w-full hyphens-auto break-words"><span class="block font-medium leading-tight max-sm:text-[0.95rem] max-[22.4rem]:text-sm max-[22.4rem]:tracking-tight">{{ tp.label }}</span><span class="mt-0.5 hidden text-xs sm:block" :class="topic === tp.key ? 'opacity-70' : 'text-mute'">{{ tp.blurb }}</span></span>
          </button>
        </li>
      </ul>
    </section>

    <section class="mt-9 sm:mt-10" aria-labelledby="faq-h">
      <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-t-2 border-ink pt-4"><h2 id="faq-h" class="min-w-0 font-display text-3xl font-semibold [overflow-wrap:anywhere]">{{ topic === 'all' ? t('support.faqTitle') : topics.find((x) => x.key === topic)?.label }}</h2><button v-if="topic !== 'all' || q" type="button" class="inline-flex shrink-0 items-center text-sm font-medium text-brand-ink underline-offset-4 hover:underline max-sm:min-h-10" @click="topic = 'all'; q = ''">{{ t('support.showAll') }}</button></div>
      <div v-if="!center && status !== 'error'" class="mt-4" aria-busy="true"><span class="sr-only">{{ t('support.load.loading') }}</span><div v-for="i in 6" :key="i" class="flex items-center justify-between gap-4 border-t border-line py-4 first:border-t-0" aria-hidden="true"><div class="h-4 animate-pulse rounded bg-tint" :style="{ width: `${45 + ((i * 17) % 40)}%` }" /><div class="h-4 w-4 rounded bg-tint" /></div></div>
      <div v-else-if="!center" class="mt-4 rounded-panel bg-tint p-6 text-center sm:p-10" role="alert"><p class="font-display text-xl font-semibold">{{ t('support.load.failedTitle') }}</p><p class="mt-1 text-sm text-mute">{{ t('support.load.failedBody') }}</p><button type="button" class="mt-4 min-h-10 rounded-ctl bg-pick px-4 py-2 text-sm font-semibold text-on-pick" @click="refresh()">{{ t('support.load.retry') }}</button></div>
      <div v-else-if="searchFailed" class="mt-4 rounded-panel bg-tint p-6 text-center sm:p-10" role="alert"><p class="font-display text-xl font-semibold">{{ t('support.load.failedTitle') }}</p><p class="mt-1 text-sm text-mute">{{ t('support.load.failedBody') }}</p><button type="button" class="mt-4 min-h-10 rounded-ctl bg-pick px-4 py-2 text-sm font-semibold text-on-pick" @click="finder.ask">{{ t('support.load.retry') }}</button></div>
      <ul v-else-if="shown.length" class="mt-4 transition-opacity duration-200" :class="searching ? 'opacity-60' : ''" :aria-busy="searching || undefined">
        <li v-for="(f, i) in shown" :key="f.key" :class="i ? 'border-t border-line' : ''">
          <h3 :id="`h-${f.key}`" class="scroll-mt-24 font-sans text-base tracking-normal"><button type="button" class="flex min-h-12 w-full items-center justify-between gap-4 py-4 text-left font-medium transition-colors [overflow-wrap:anywhere] hover:text-brand-ink" :aria-expanded="openQ === f.key" :aria-controls="`a-${f.key}`" @click="openQ = openQ === f.key ? null : f.key">{{ f.question }}<ChevronDown class="h-4 w-4 shrink-0 text-mute transition-transform duration-300" :class="openQ === f.key ? 'rotate-180' : ''" aria-hidden /></button></h3>
          <div :id="`a-${f.key}`" class="grid transition-[grid-template-rows] duration-300 ease-expo" :class="openQ === f.key ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
            <div class="overflow-hidden" :inert="openQ !== f.key">
              <div class="pb-5"><p class="max-w-prose whitespace-pre-line leading-relaxed text-ink-2">{{ f.answer }}</p>
                <SupportHelpFeedback :article="f.key" :reasons="center.reasons" @boris="openChat('boris')" @agent="openChat('agent')" />
                <p v-if="statsOf(f.key)" class="mt-3 inline-flex flex-wrap items-center gap-x-2 rounded-tag bg-warn-tint px-2.5 py-1 text-xs text-warn"><span class="font-semibold">{{ t('support.admin.badge') }}</span><span class="tabular-nums">{{ statsOf(f.key)!.votes ? `${t('support.admin.counts', { yes: statsOf(f.key)!.helpful, no: statsOf(f.key)!.not_helpful })} · ${t('support.admin.rate', { rate: Math.round((statsOf(f.key)!.helpful_rate ?? 0) * 100) })}` : t('support.admin.noVotes') }}</span></p>
              </div>
            </div>
          </div>
        </li>
      </ul>
      <div v-else class="mt-4 rounded-panel bg-tint p-6 text-center sm:p-10"><p class="font-display text-xl font-semibold [overflow-wrap:anywhere]">{{ t('support.noMatch.title', { q }) }}</p><p class="mt-1 text-sm text-mute">{{ t('support.noMatch.body') }}</p></div>
    </section>

    <ClientOnly><SupportHelpAdmin v-if="isAdmin" ref="adminEl" @open="openArticle" /></ClientOnly>

    <section class="mt-12" aria-labelledby="more-h">
      <h2 id="more-h" class="font-display text-2xl font-semibold">{{ t('support.more.title') }}</h2>
      <p class="mt-1 text-mute">{{ t('support.more.body') }}</p>
      <!-- One list on a phone, two cards from there up. -->
      <div class="mt-4 grid max-sm:divide-y max-sm:divide-line max-sm:overflow-hidden max-sm:rounded-card max-sm:bg-surface max-sm:ring-1 max-sm:ring-line sm:grid-cols-2 sm:gap-4">
        <button v-for="w in ways" :key="w.id" type="button" class="flex items-center gap-3.5 p-4 text-left transition-[color,background-color,box-shadow] active:bg-tint sm:items-start sm:gap-4 sm:rounded-panel sm:bg-surface sm:p-5 sm:ring-1 sm:hover:shadow-soft" :class="chat === w.id ? 'sm:ring-2 sm:ring-brand' : 'sm:ring-line'" @click="openChat(w.id)">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-full sm:h-12 sm:w-12" :class="w.id === 'boris' ? 'bg-tint' : 'bg-night text-white'"><BrandBoris v-if="w.id === 'boris'" :size="32" /><Headset v-else class="h-5 w-5" aria-hidden /></span>
          <span class="min-w-0 flex-1">
            <span class="block font-display text-lg font-semibold leading-tight">{{ w.title }}</span>
            <span v-if="w.id === 'boris'" class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-brand-ink">{{ t('site.aiLabel') }}<span v-if="!flags.support" class="rounded-tag bg-warn-tint px-2 py-0.5 text-xs font-semibold text-warn">{{ t('support.more.boris.paused') }}</span></span>
            <span class="mt-1 block text-sm text-mute sm:hidden">{{ w.id === 'boris' && !flags.support ? t('support.more.boris.off') : w.short }}</span>
            <span class="mt-1 hidden text-sm text-mute sm:block">{{ w.id === 'boris' && !flags.support ? `${t('support.more.boris.off')} ` : '' }}{{ w.body }}</span>
          </span>
          <ChevronRight class="h-5 w-5 shrink-0 text-mute sm:hidden" aria-hidden />
        </button>
      </div>

      <div ref="chatEl" class="scroll-mt-24"><ClientOnly><SupportChat v-model="chat" :summary="summary" :boris="flags.support" @handoff="handoff" /></ClientOnly></div>
    </section>
  </div>
</template>
