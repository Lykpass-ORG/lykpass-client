<script setup lang="ts">
import { MailQuestion, Search, UserMinus, X } from 'lucide-vue-next'
import type { ApiMarketingOverview, ApiSubscriber, SubscriberStatus } from '~/utils/api'

/**
 * Who gets the emails and who has opted out, with when, how and (if they said) why. The organizer can
 * opt someone out who asked them to, never in: only the person can do that. People who ticked a box signed
 * out and haven't confirmed from their inbox are only counted (the API never lists them), with why.
 */
const props = defineProps<{ overview: ApiMarketingOverview }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const api = useMarketingApi()
const toast = useToast()
const { confirm } = useConfirm()
const PER_PAGE = 25
type Shown = Extract<SubscriberStatus, 'SUBSCRIBED' | 'UNSUBSCRIBED'>
const shown = ref<Shown>(route.query.show === 'opted-out' ? 'UNSUBSCRIBED' : 'SUBSCRIBED')
const q = ref('')
const asked = ref('')
const list = useCursorPages<ApiSubscriber>((cursor) => api.subscribers(shown.value, asked.value, cursor, PER_PAGE))
void list.load()
watch(shown, (s) => { void list.load(); void router.replace({ query: { ...route.query, show: s === 'UNSUBSCRIBED' ? 'opted-out' : undefined } }) })
watch(() => route.query.show, (v) => { shown.value = v === 'opted-out' ? 'UNSUBSCRIBED' : 'SUBSCRIBED' }) // the link on the card above
let typing: ReturnType<typeof setTimeout> | undefined
watch(q, (v) => { clearTimeout(typing); typing = setTimeout(() => { if (asked.value !== v.trim()) { asked.value = v.trim(); void list.load() } }, 300) })
onBeforeUnmount(() => clearTimeout(typing))
const rows = computed(() => list.items.value)
const counts = computed<Record<Shown, number>>(() => ({ SUBSCRIBED: props.overview.subscribers.subscribed, UNSUBSCRIBED: props.overview.subscribers.opted_out }))
const reasons = computed(() => { const all = props.overview.reasons.reduce((s, r) => s + r.count, 0); return [...props.overview.reasons].sort((a, b) => b.count - a.count).map((r) => ({ ...r, pct: Math.round((r.count / Math.max(1, all)) * 100) })) })
const day = (iso: string) => fmtDate(iso, { day: 'numeric', month: 'short', year: 'numeric' })

const busy = ref<string | null>(null)
const remove = async (s: ApiSubscriber) => {
  if (!(await confirm({ icon: UserMinus, tone: 'bad', title: t('mkt.people.removeTitle', { name: s.name || s.email }), body: t('mkt.people.removeBody'), confirmLabel: t('mkt.people.remove') }))) return
  busy.value = s.id
  try { toast.push(await api.removeSubscriber(s.id)); void list.refresh(); emit('changed') } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) } finally { busy.value = null }
}
/** Where a long address may go to a new line: after the @ or a dot, not in the middle of a word. */
const pieces = (v: string) => v.split(/(?<=[@.])/)
</script>

<template>
  <div id="mkt-people" class="scroll-mt-20 space-y-4">
    <div class="flex flex-col gap-3 rounded-card bg-surface p-3 ring-1 ring-sep sm:p-4 lg:flex-row lg:items-center">
      <div role="group" :aria-label="t('mkt.people.show')" class="flex shrink-0 rounded-card bg-tint p-1 max-[359px]:flex-col">
        <button v-for="k in (['SUBSCRIBED', 'UNSUBSCRIBED'] as const)" :key="k" type="button" :aria-pressed="shown === k" class="min-h-11 min-w-0 flex-1 rounded-ctl px-3 py-2 sm:px-4 text-sm font-semibold transition-colors lg:flex-none" :class="shown === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="shown = k">{{ t(`mkt.people.${k}`) }} <span class="tabular font-normal text-mute">{{ fmtNumber(counts[k]) }}</span></button>
      </div>
      <div class="relative min-w-0 flex-1">
        <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
        <label for="mkt-q" class="sr-only">{{ t('mkt.people.search') }}</label>
        <input id="mkt-q" v-model="q" type="search" autocomplete="off" autocapitalize="off" enterkeyhint="search" maxlength="100" :placeholder="t('mkt.people.search')" :class="q ? 'pr-12' : 'pr-3'" class="field-bare w-full text-ellipsis rounded-card bg-tint py-3 pl-10 text-base lg:text-sm [&::-webkit-search-cancel-button]:hidden">
        <button v-if="q" type="button" class="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full hover:bg-tint-2" :aria-label="t('org.attendees.clearSearch')" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
      </div>
    </div>
    <div v-if="shown === 'SUBSCRIBED' && overview.subscribers.pending" class="flex items-start gap-3 rounded-card bg-grp p-4 text-sm">
      <MailQuestion class="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" :stroke-width="1.5" aria-hidden />
      <div class="min-w-0"><p class="font-semibold">{{ t('mkt.people.pending', { n: fmtNumber(overview.subscribers.pending) }, overview.subscribers.pending) }}</p><p class="mt-1 max-w-2xl text-pretty text-mute">{{ t('mkt.people.pendingWhy') }}</p></div>
    </div>

    <section v-if="shown === 'UNSUBSCRIBED' && reasons.length" class="rounded-card bg-surface p-4 ring-1 ring-sep sm:p-5" aria-labelledby="mkt-why">
      <h2 id="mkt-why" class="font-display text-xl font-semibold">{{ t('mkt.people.why') }}</h2>
      <ul class="mt-3 space-y-2.5 text-sm">
        <li v-for="r in reasons" :key="r.reason"><div class="flex items-baseline justify-between gap-3"><span class="min-w-0">{{ t(`mkt.reasons.${r.reason}`) }}</span><span class="tabular shrink-0 text-mute">{{ fmtNumber(r.count) }}</span></div><div class="mt-1 h-1.5 overflow-hidden rounded-tag bg-sep" aria-hidden="true"><div class="h-full bg-ink-2" :style="{ width: `${r.pct}%` }" /></div></li>
      </ul>
    </section>

    <div v-if="list.failed.value" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ t('auth.err.network') }} <button type="button" class="font-semibold underline" @click="list.load()">{{ t('common.retry') }}</button></div>
    <div v-else-if="!rows" class="space-y-2" aria-busy="true" :aria-label="t('common.loading')"><div v-for="i in 4" :key="i" class="skel h-16 rounded-card" /></div>
    <template v-else-if="!rows.length">
      <div v-if="asked" class="border-t border-sep py-12 text-center"><p class="font-display text-xl font-semibold">{{ t('org.attendees.noMatch') }}</p></div>
      <OrgMarketingGrow v-else-if="shown === 'SUBSCRIBED'" />
      <div v-else class="border-t border-sep py-12 text-center"><p class="font-display text-xl font-semibold">{{ t('mkt.people.noneOut') }}</p><p class="mx-auto mt-1 max-w-sm text-sm text-mute">{{ t('mkt.people.noneOutBody') }}</p></div>
    </template>
    <ul v-else class="divide-y divide-line overflow-hidden rounded-card bg-surface ring-1 ring-sep">
      <li v-for="s in rows" :key="s.id" class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 px-4 py-3 sm:flex sm:items-center sm:gap-x-4 sm:px-5">
        <div class="min-w-0 sm:flex-1" :class="s.status === 'SUBSCRIBED' ? '' : 'max-sm:col-span-2'">
          <p class="font-semibold [overflow-wrap:anywhere]"><template v-for="(x, i) in pieces(s.name || s.email)" :key="i"><wbr v-if="i">{{ x }}</template></p>
          <p v-if="s.name" class="text-sm text-mute [overflow-wrap:anywhere]"><template v-for="(x, i) in pieces(s.email)" :key="i"><wbr v-if="i">{{ x }}</template></p>
        </div>
        <div class="min-w-0 text-sm text-mute max-sm:col-span-2 sm:max-w-[45%] sm:text-right">
          <template v-if="s.status === 'SUBSCRIBED'"><p>{{ t('mkt.people.since', { date: day(s.since) }) }}</p><p class="text-xs">{{ t(`mkt.source.${s.source}`) }}</p></template>
          <template v-else><p>{{ t('mkt.people.left', { date: day(s.since) }) }}</p><p class="text-xs">{{ s.unsubscribe_source ? t(`mkt.left.${s.unsubscribe_source}`) : '' }}<template v-if="s.unsubscribe_reason"> · {{ t(`mkt.reasons.${s.unsubscribe_reason}`) }}</template></p></template>
        </div>
        <button v-if="s.status === 'SUBSCRIBED'" type="button" class="min-h-11 shrink-0 rounded-ctl px-3 text-sm font-medium text-mute hover:bg-tint hover:text-ink disabled:opacity-40 max-sm:col-start-2 max-sm:row-start-1 max-sm:-mr-3 max-sm:-mt-1.5" :disabled="busy === s.id" :aria-label="t('mkt.people.removeLabel', { name: s.name || s.email })" @click="remove(s)">{{ t('mkt.people.remove') }}</button>
      </li>
    </ul>
    <UiPager v-if="rows" :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="rows.length" :busy="list.turning.value" scroll-to="mkt-people" @update:model-value="list.go" />
    <p class="text-pretty text-sm text-mute">{{ t('mkt.people.rules') }}</p>
  </div>
</template>
