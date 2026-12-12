<script setup lang="ts">
import { Info, Send, UserMinus, Users } from 'lucide-vue-next'
import type { ApiMarketingOverview, ApiMarketingSender } from '~/utils/api'

/*
 * Marketing emails, from the API: write one about an event, see what went out, and who gets them or has
 * opted out. Only people who agreed are ever emailed; the API enforces that, this page only explains it.
 */
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.marketing')} · Lykpass` }))
const route = useRoute()
const router = useRouter()
const api = useMarketingApi()
const { role } = useOrgRole()
const orgId = useCurrentOrganizerId()

type Tab = 'write' | 'sent' | 'people'
const tabs: Tab[] = ['write', 'sent', 'people']
const tab = computed<Tab>({
  get: () => (tabs.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'write'),
  set: (k) => { void router.replace({ query: { ...route.query, tab: k === 'write' ? undefined : k, show: undefined } }) },
})
const onKey = (e: KeyboardEvent) => {
  const i = tabs.indexOf(tab.value)
  const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null
  if (to === null) return
  e.preventDefault()
  const next = tabs[(to + tabs.length) % tabs.length]!
  tab.value = next
  nextTick(() => document.getElementById(`mkt-tab-${next}`)?.focus())
}

const overview = ref<ApiMarketingOverview | null>(null)
const failed = ref(false)
const load = async () => {
  failed.value = false
  try { overview.value = await api.overview() } catch { failed.value = true }
}
watch(orgId, (id) => { overview.value = null; if (id && role.value !== 'door') void load() }, { immediate: true })
const onSender = (s: ApiMarketingSender) => { if (overview.value) overview.value = { ...overview.value, sender: s } }
const onSent = () => { tab.value = 'sent'; void load() }

const { slug, ev, pick, status: chosen, retry: retryChosen } = useChosenEvent()
const over = computed(() => !!ev.value && (ev.value.status === 'cancelled' || isOver(ev.value)))
const people = computed(() => overview.value?.subscribers)
/** To the people who still have to confirm: why they aren't on the list yet is explained there. */
const showWaiting = () => { void router.replace({ query: { ...route.query, tab: 'people', show: undefined } }) }
const left = computed(() => overview.value?.sending.left_today)
</script>

<template>
  <div class="space-y-6">
    <header class="dash-in min-w-0">
      <h1 class="font-display text-3xl font-semibold sm:text-4xl">{{ t('org.nav.marketing') }}</h1>
      <p class="mt-1 max-w-2xl text-pretty text-mute">{{ t('mkt.intro') }}</p>
    </header>

    <p v-if="role === 'door'" class="flex items-start gap-2 rounded-card bg-grp p-4 text-sm text-mute"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('mkt.noAccess') }}</p>
    <div v-else-if="failed && !overview" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep" role="alert">
      <p class="font-display text-xl font-semibold">{{ t('mkt.loadFailed') }}</p>
      <UiAppButton variant="soft" class="mt-4" @click="load">{{ t('common.retry') }}</UiAppButton>
    </div>
    <div v-else-if="!overview" class="space-y-3" aria-busy="true" :aria-label="t('common.loading')"><div class="skel h-20 rounded-card" /><div class="skel h-12 rounded-card" /><div class="skel h-72 rounded-card" /></div>

    <template v-else>
      <dl class="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <div class="min-w-0 rounded-card bg-surface p-4 ring-1 ring-sep">
          <dt class="flex items-center gap-2 text-sm text-mute"><Users class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('mkt.stats.subscribers') }}</dt>
          <dd class="tabular mt-1 font-display text-3xl font-semibold leading-none">{{ fmtNumber(people!.subscribed) }}</dd>
          <dd class="mt-1.5 text-sm text-mute">{{ t('mkt.stats.new30', { n: fmtNumber(people!.new_30_days) }) }}</dd>
          <dd v-if="people!.pending"><button type="button" class="min-h-11 text-left text-sm font-medium underline underline-offset-2" @click="showWaiting">{{ t('mkt.stats.waiting', { n: fmtNumber(people!.pending) }, people!.pending) }}</button></dd>
        </div>
        <div class="min-w-0 rounded-card bg-surface p-4 ring-1 ring-sep">
          <dt class="flex items-center gap-2 text-sm text-mute"><UserMinus class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('mkt.stats.optedOut') }}</dt>
          <dd class="tabular mt-1 font-display text-3xl font-semibold leading-none">{{ fmtNumber(people!.opted_out) }}</dd>
          <dd class="mt-1.5 text-sm text-mute">{{ t('mkt.stats.out30', { n: fmtNumber(people!.opted_out_30_days) }) }}</dd>
        </div>
        <div v-if="left != null && overview.sending.per_day" class="col-span-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-card bg-surface p-4 ring-1 ring-sep lg:col-span-1 lg:block">
          <dt class="flex min-w-0 items-center gap-2 text-sm text-mute"><Send class="h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> <span class="min-w-0">{{ t('mkt.stats.today') }}</span> <UiHint :text="t('mkt.stats.todayHint', { n: fmtNumber(overview.sending.per_day) })" :label="t('mkt.stats.today')" /></dt>
          <dd class="tabular font-display text-2xl font-semibold leading-none lg:mt-1 lg:text-3xl">{{ fmtNumber(left) }}<span class="text-lg font-normal text-mute"> / {{ fmtNumber(overview.sending.per_day) }}</span></dd>
          <dd class="col-span-2 mt-2.5 h-1.5 overflow-hidden rounded-tag bg-sep" aria-hidden="true"><span class="block h-full bg-brand transition-[width] duration-500" :style="{ width: `${Math.min(100, (left / overview.sending.per_day) * 100)}%` }" /></dd>
        </div>
      </dl>

      <div role="tablist" :aria-label="t('org.nav.marketing')" class="flex rounded-card bg-grp p-1 sm:inline-flex" @keydown="onKey">
        <button v-for="k in tabs" :id="`mkt-tab-${k}`" :key="k" type="button" role="tab" :aria-selected="tab === k" aria-controls="mkt-panel" :tabindex="tab === k ? 0 : -1"
          class="min-h-11 flex-auto rounded-ctl px-2 py-2 text-sm font-semibold transition-colors sm:flex-none sm:px-5" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ t(`mkt.tabs.${k}`) }}</button>
      </div>

      <div id="mkt-panel" role="tabpanel" :aria-labelledby="`mkt-tab-${tab}`">
        <template v-if="tab === 'write'">
          <div v-if="chosen === 'empty'" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
            <BrandBoris :size="64" class="mx-auto" />
            <p class="mt-3 font-display text-xl font-semibold">{{ t('mkt.noEvents.title') }}</p>
            <p class="mx-auto mt-1 max-w-sm text-sm text-mute">{{ t('mkt.noEvents.body') }}</p>
          </div>
          <div v-else-if="chosen === 'error'" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep" role="alert">
            <p class="font-display text-xl font-semibold">{{ t('auth.err.network') }}</p>
            <UiAppButton variant="soft" class="mt-4" @click="retryChosen">{{ t('common.retry') }}</UiAppButton>
          </div>
          <template v-else>
            <div class="max-w-2xl"><label for="mkt-ev" class="mb-1.5 block text-sm font-medium">{{ t('mkt.event') }}</label><OrgEventPicker id="mkt-ev" v-model="slug" :selected="ev" :label="t('mkt.event')" @pick="pick" /></div>
            <p v-if="over" class="mt-4 flex max-w-2xl items-start gap-2 rounded-card bg-warn-tint p-4 text-sm text-warn" role="status"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('mkt.over') }}</p>
            <OrgMarketingCompose v-else-if="ev" :key="ev.id" :event="ev" :overview="overview" class="mt-8" @sent="onSent" @sender="onSender" @changed="load" />
            <div v-else class="mt-8 space-y-3" aria-busy="true"><div class="skel h-12 rounded-card" /><div class="skel h-72 rounded-card" /></div>
          </template>
        </template>
        <OrgMarketingCampaigns v-else-if="tab === 'sent'" :sending="overview.sending" @write="tab = 'write'" @changed="load" />
        <OrgMarketingPeople v-else :overview="overview" @changed="load" />
      </div>
    </template>
  </div>
</template>
