<script setup lang="ts">
import { Banknote, ChevronRight, Loader2, Lock, Plus, RefreshCw, Search, X } from 'lucide-vue-next'
import type { ApiCountry, ApiPayoutSetup } from '~/utils/api'

// The organizer's payout accounts: one per country it sells tickets in, each at that country's payment
// provider (a Lagos promoter with a party in Berlin has Paystack at home and Stripe for Germany). Revenue
// from a country is paid out through that country's account. Each row (<OrgPayoutCountry>) handles its own setup.
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { can, workspace } = useOrgRole()
const payouts = usePayouts()
const { setups } = payouts
const countries = useCountries()

const allowed = computed(() => can('payouts.manage'))
// Step 2: nothing new is set up until the identity check (step 1, <OrgIdentityCheck>) is approved.
const identity = useVerification()
const locked = computed(() => !identity.verified.value)
const loadFailed = ref(false)
const restart = ref('') // the country whose provider link had expired: its row asks again at once
const adding = ref<ApiPayoutSetup | null>(null) // a country being added: shown until its account is opened

/* ---- loading, and landing back from the provider (?setup=return|refresh&country=XX) ---- */
const fetchAll = async () => {
  loadFailed.value = false
  try { await payouts.load() } catch { loadFailed.value = true }
}
const landed = async () => {
  const back = route.query.setup
  const country = typeof route.query.country === 'string' ? route.query.country.toUpperCase() : ''
  await fetchAll()
  if (back !== 'return' && back !== 'refresh') return
  await router.replace({ query: { ...route.query, setup: undefined, country: undefined } })
  const code = country || payouts.home.value?.country
  if (!code || loadFailed.value) return
  if (back === 'refresh') { restart.value = code; return } // the link had expired: fetch a new one
  try {
    const now = await payouts.refresh(code)
    if (['ACTIVE', 'IN_REVIEW', 'ACTION_REQUIRED'].includes(now.status)) toast.push(t(`org.payouts.setup.back.${now.status}`), { tone: now.status === 'ACTION_REQUIRED' ? 'warn' : 'ok' })
  } catch { /* the list already shows the last known state */ }
}
// Loads for an owner, and again when they switch to another organizer.
watch([() => workspace.value?.organizer_id, allowed], () => { payouts.clear(); adding.value = null; if (allowed.value) void landed() }, { immediate: true })

/* ---- adding a country ---- */
const picker = ref(false)
const pick = ref('') // the country being opened (its row shows a spinner)
const picking = ref(false)
// Searched by the API: the country's name in the reader's language, its English name or its code ("de", "Allemagne").
const api = useApi()
const finder = useApiSearch<string>(async (words) => (await api.get<ApiCountry[]>(`/countries?q=${encodeURIComponent(words)}`)).data.map((c) => c.code))
const { q, searching, failed: searchFailed } = finder
const names = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }))
const collator = computed(() => new Intl.Collator(locale.value))
// Countries where payouts are open and the organizer has no account yet.
const offered = computed(() => {
  const have = new Set((setups.value ?? []).map((s) => s.country))
  return (countries.countries.value ?? [])
    .filter((c) => c.payout_provider && !have.has(c.code))
    .map((c) => ({ code: c.code, name: names.value.of(c.code) ?? c.code, provider: c.payout_provider!, currency: c.currency }))
    .sort((a, b) => collator.value.compare(a.name, b.name))
})
const shown = computed(() => {
  if (searchFailed.value) return []
  const found = finder.results.value
  return found ? offered.value.filter((c) => found.includes(c.code)) : offered.value
})
const openPicker = () => { pick.value = ''; q.value = ''; picker.value = true; void countries.load() }
const closePicker = () => { if (!picking.value) picker.value = false }
// One tap: the country's payout row opens with its setup straight away.
const choose = async (code: string) => {
  if (picking.value) return
  pick.value = code
  picking.value = true
  try {
    adding.value = await payouts.get(code)
    picker.value = false
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) }
  finally { picking.value = false; pick.value = '' }
}
// Its account is open: it is part of the list now.
const onOpened = async (country: string) => { if (adding.value?.country === country) adding.value = null; await fetchAll() }

const rows = computed(() => {
  const list = setups.value ?? []
  const extra = adding.value
  return extra && !list.some((s) => s.country === extra.country) ? [...list, extra] : list
})
const canAdd = computed(() => allowed.value && !locked.value && !!setups.value && !adding.value)
</script>

<template>
  <section class="overflow-hidden rounded-card bg-surface ring-1 ring-sep" aria-labelledby="acc-h" :aria-busy="allowed && !setups && !loadFailed">
    <header class="flex flex-col gap-4 border-b border-sep p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div class="flex min-w-0 flex-1 items-start gap-3">
        <span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl bg-tint text-ink-2"><Banknote class="h-5 w-5" aria-hidden /></span>
        <div class="min-w-0">
          <h3 id="acc-h" class="font-semibold">{{ t('org.payouts.countries.listTitle') }}</h3>
          <p class="text-sm text-mute">{{ allowed ? t('org.payouts.countries.intro') : t('org.payouts.setup.ownerOnly') }}</p>
          <p v-if="allowed && locked && identity.check.value" class="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-ink-2"><Lock class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {{ t('org.verify.lockedHint') }}</p>
        </div>
      </div>
      <UiAppButton v-if="canAdd" variant="outline" class="w-full sm:w-auto" @click="openPicker"><Plus class="h-4 w-4" aria-hidden /> {{ t('org.payouts.countries.add') }}</UiAppButton>
    </header>

    <template v-if="allowed">
      <div v-if="loadFailed" class="flex flex-wrap items-center justify-between gap-3 p-5">
        <p class="text-sm text-mute" role="alert">{{ t('org.payouts.setup.loadError') }}</p>
        <UiAppButton variant="soft" @click="fetchAll"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
      </div>
      <ul v-else-if="setups">
        <li v-for="(s, i) in rows" :key="s.country" :class="i ? 'border-t border-sep' : ''">
          <OrgPayoutCountry :setup="s" :locked="locked" :auto-start="restart === s.country || adding?.country === s.country" @opened="onOpened" />
        </li>
      </ul>
      <div v-else class="space-y-2 p-5"><span class="block h-4 w-56 max-w-full animate-pulse rounded bg-line" /><span class="block h-4 w-40 max-w-full animate-pulse rounded bg-line" /></div>
    </template>

    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="picker" class="fixed inset-0 z-[85] flex items-end justify-center bg-night/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pc-h" @click.self="closePicker" @keydown.esc="closePicker">
          <div class="sheet-panel flex h-[88dvh] w-full max-w-md flex-col rounded-t-panel bg-surface shadow-lift sm:h-auto sm:max-h-[80dvh] sm:rounded-panel">
            <div class="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" aria-hidden="true" />
            <header class="flex shrink-0 items-start gap-3 px-5 pt-4 sm:px-6 sm:pt-6">
              <div class="min-w-0 flex-1">
                <h2 id="pc-h" class="font-display text-2xl font-semibold leading-tight">{{ t('org.payouts.countries.add') }}</h2>
                <p class="mt-1.5 text-sm text-mute">{{ t('org.payouts.countries.pickText') }}</p>
              </div>
              <button type="button" class="-mr-1.5 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" :aria-label="t('common.close')" @click="closePicker"><X class="h-5 w-5" aria-hidden /></button>
            </header>
            <div v-if="offered.length > 6" class="relative shrink-0 px-5 pt-4 sm:px-6">
              <Loader2 v-if="searching" class="pointer-events-none absolute left-8 top-1/2 h-4 w-4 animate-spin text-mute sm:left-9" aria-hidden />
              <Search v-else class="pointer-events-none absolute left-8 top-1/2 mt-2 h-4 w-4 -translate-y-1/2 text-mute sm:left-9" aria-hidden />
              <input v-model="q" type="search" enterkeyhint="search" maxlength="100" autocomplete="off" :spellcheck="false" :aria-label="t('org.payouts.countries.search')" :placeholder="t('org.payouts.countries.search')" aria-controls="pc-list"
                class="field-bare w-full rounded-ctl bg-tint py-2.5 pl-10 pr-3 text-base placeholder:text-mute/70">
            </div>
            <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-3 sm:pb-4">
              <ul v-if="offered.length" id="pc-list" class="transition-opacity duration-200" :class="searching ? 'opacity-60' : ''" :aria-busy="searching || undefined" :aria-label="t('org.payouts.countries.country')">
                <li v-for="c in shown" :key="c.code">
                  <button type="button" class="flex min-h-14 w-full items-center gap-3 rounded-ctl px-3 py-2 text-left transition-colors hover:bg-tint active:bg-tint disabled:opacity-60" :disabled="picking" @click="choose(c.code)">
                    <UiFlag :country="c.code" class="!h-6 !w-8 !rounded-[0.3rem]" />
                    <span class="min-w-0 flex-1">
                      <span class="block truncate font-medium">{{ c.name }}</span>
                      <span class="block text-xs text-mute">{{ c.currency }}</span>
                    </span>
                    <OrgProviderBadge :provider="c.provider" />
                    <Loader2 v-if="picking && pick === c.code" class="h-4 w-4 shrink-0 animate-spin text-mute" aria-hidden />
                    <ChevronRight v-else class="h-4 w-4 shrink-0 text-mute" aria-hidden />
                  </button>
                </li>
                <li v-if="searchFailed" class="px-3 py-10 text-center text-sm text-mute" role="alert">{{ t('auth.err.network') }} <button type="button" class="font-semibold text-brand-ink" @click="finder.ask">{{ t('common.retry') }}</button></li>
                <li v-else-if="!shown.length" class="px-3 py-10 text-center text-sm text-mute">{{ t('org.payouts.countries.noMatch') }}</li>
              </ul>
              <p v-else-if="countries.failed.value" class="px-3 py-6 text-sm text-bad" role="alert">{{ t('org.payouts.countries.loadError') }}</p>
              <div v-else-if="countries.loading.value" class="space-y-2 px-3 py-2"><span v-for="n in 4" :key="n" class="block h-12 animate-pulse rounded-ctl bg-line" /></div>
              <p v-else class="px-3 py-6 text-sm text-mute">{{ t('org.payouts.countries.none') }}</p>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<style scoped>
.sheet-enter-active, .sheet-leave-active { transition: opacity .2s ease; }
.sheet-enter-active .sheet-panel, .sheet-leave-active .sheet-panel { transition: transform .34s cubic-bezier(.32, .72, 0, 1); }
.sheet-enter-from, .sheet-leave-to { opacity: 0; }
.sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: translateY(100%); }
@media (min-width: 640px) { .sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: translateY(12px) scale(.98); } }
@media (prefers-reduced-motion: reduce) { .sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: none; } }
</style>
