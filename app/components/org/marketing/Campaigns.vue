<script setup lang="ts">
import { CircleStop } from 'lucide-vue-next'
import type { ApiCampaign, ApiMarketingSending } from '~/utils/api'

/** What went out and what is going out. Reads itself again while one is still sending and the page is in view. */
const props = defineProps<{ sending: ApiMarketingSending }>()
const emit = defineEmits<{ write: []; changed: [] }>()
const { t } = useI18n()
const api = useMarketingApi()
const toast = useToast()
const { confirm } = useConfirm()
const PER_PAGE = 10
const list = useCursorPages<ApiCampaign>((cursor) => api.campaigns(cursor, PER_PAGE))
void list.load()
const rows = computed(() => list.items.value)

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { if (document.visibilityState === 'visible' && rows.value?.some((c) => c.status === 'SENDING')) { void list.refresh(); emit('changed') } }, 20_000) })
onBeforeUnmount(() => clearInterval(timer))

const tone: Record<ApiCampaign['status'], string> = { SENDING: 'bg-info-tint text-info', SENT: 'bg-ok-tint text-ok', STOPPED: 'bg-tint-2 text-mute' }
const pct = (c: ApiCampaign) => (c.recipients ? Math.round(((c.recipients - c.waiting) / c.recipients) * 100) : 0)
/** Only what says something: nobody needs to read "0 complaints". */
const numbers = (c: ApiCampaign) => [
  { k: 'optOuts', n: c.opt_outs, always: true }, { k: c.status === 'STOPPED' ? 'notSent' : 'skipped', n: c.skipped }, { k: 'failed', n: c.failed }, { k: 'complaints', n: c.complaints },
].filter((x) => x.always || x.n)
const busy = ref<string | null>(null)
const stop = async (c: ApiCampaign) => {
  if (!(await confirm({ icon: CircleStop, tone: 'bad', title: t('mkt.sent.stopTitle'), body: t('mkt.sent.stopBody', { n: fmtNumber(c.waiting), sent: fmtNumber(c.sent) }, c.waiting), confirmLabel: t('mkt.sent.stop') }))) return
  busy.value = c.id
  try { await api.stop(c.id); toast.push(t('mkt.sent.stopped')) } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) } finally { busy.value = null; void list.refresh(); emit('changed') }
}
</script>

<template>
  <div id="mkt-sent" class="scroll-mt-20">
    <div v-if="list.failed.value" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ t('auth.err.network') }} <button type="button" class="font-semibold underline" @click="list.load()">{{ t('common.retry') }}</button></div>
    <div v-else-if="!rows" class="space-y-3" aria-busy="true" :aria-label="t('common.loading')"><div v-for="i in 3" :key="i" class="skel h-36 rounded-card" /></div>
    <div v-else-if="!rows.length" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
      <BrandBoris :size="64" class="mx-auto" />
      <p class="mt-3 font-display text-xl font-semibold">{{ t('mkt.sent.emptyTitle') }}</p>
      <p class="mx-auto mt-1 max-w-sm text-sm text-mute">{{ t('mkt.sent.emptyBody') }}</p>
      <UiAppButton variant="night" class="mt-5" @click="emit('write')">{{ t('mkt.sent.write') }}</UiAppButton>
    </div>
    <ul v-else class="space-y-3">
      <li v-for="c in rows" :key="c.id" class="rounded-card bg-surface p-4 ring-1 ring-sep sm:p-5">
        <div class="flex items-start gap-4">
          <img :src="c.event.image_url || DEFAULT_COVER" alt="" loading="lazy" class="hidden aspect-[4/3] h-16 shrink-0 rounded-ctl bg-tint object-cover sm:block">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1"><span class="rounded-tag px-2 py-0.5 text-xs font-semibold" :class="tone[c.status]">{{ t(`mkt.sent.status.${c.status}`) }}</span><span class="meta">{{ fmtDate(c.created_at, { day: 'numeric', month: 'short', year: 'numeric' }) }}, {{ fmtTime(c.created_at) }}</span></div>
            <h3 class="mt-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{{ c.subject }}</h3>
            <p class="mt-0.5 text-sm text-mute [overflow-wrap:anywhere]">{{ c.event.title }} · {{ t(`mkt.sent.audience.${c.audience}`) }}</p>
          </div>
        </div>
        <div class="mt-4 flex items-baseline justify-between gap-3 text-sm"><span><strong class="tabular font-display text-2xl font-semibold">{{ fmtNumber(c.sent) }}</strong> {{ t('mkt.sent.of', { n: fmtNumber(c.recipients) }, c.recipients) }}</span><span v-if="c.waiting" class="tabular text-mute">{{ t('mkt.sent.waiting', { n: fmtNumber(c.waiting) }, c.waiting) }}</span></div>
        <div class="mt-2 h-1.5 overflow-hidden rounded-tag bg-sep" role="progressbar" :aria-valuenow="pct(c)" aria-valuemin="0" aria-valuemax="100" :aria-label="t('mkt.sent.progress', { pct: pct(c) })"><div class="h-full transition-[width] duration-500" :class="c.status === 'STOPPED' ? 'bg-mute' : 'bg-ok'" :style="{ width: `${c.status === 'STOPPED' ? (c.sent / Math.max(1, c.recipients)) * 100 : pct(c)}%` }" /></div>
        <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute"><li v-for="x in numbers(c)" :key="x.k">{{ t(`mkt.sent.${x.k}`, { n: fmtNumber(x.n) }, x.n) }}</li></ul>
        <p v-if="c.stop_reason" class="mt-3 text-sm" :class="c.stop_reason === 'COMPLAINTS' ? 'text-bad' : 'text-mute'">{{ t(`mkt.sent.reason.${c.stop_reason}`) }}</p>
        <div v-if="c.status === 'SENDING'" class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sep pt-4">
          <p class="min-w-0 flex-1 basis-56 text-sm text-mute">{{ props.sending.left_today === 0 ? t('mkt.sent.tomorrow', { n: fmtNumber(props.sending.per_day ?? 0) }) : t('mkt.sent.ongoing') }}</p>
          <UiAppButton variant="outline" class="max-sm:w-full" :disabled="busy === c.id" @click="stop(c)"><CircleStop class="h-4 w-4" aria-hidden /> {{ t('mkt.sent.stop') }}</UiAppButton>
        </div>
      </li>
    </ul>
    <UiPager v-if="rows" :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="rows.length" :busy="list.turning.value" scroll-to="mkt-sent" @update:model-value="list.go" />
  </div>
</template>
