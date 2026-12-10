<script setup lang="ts">
import { Banknote, Globe, Plus, RefreshCw } from 'lucide-vue-next'
import type { ApiPayoutSetup } from '~/utils/api'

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
const pick = ref('')
const picking = ref(false)
const names = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }))
const collator = computed(() => new Intl.Collator(locale.value))
// Countries where payouts are open and the organizer has no account yet.
const offered = computed(() => {
  const have = new Set((setups.value ?? []).map((s) => s.country))
  return (countries.countries.value ?? [])
    .filter((c) => c.payout_provider && !have.has(c.code))
    .map((c) => ({ value: c.code, label: names.value.of(c.code) ?? c.code }))
    .sort((a, b) => collator.value.compare(a.label, b.label))
})
// Escape closes an open country list first (it listens on the document, after this dialog), then the dialog.
const listOpen = () => !!document.querySelector('[role=combobox][aria-expanded=true]')
const openPicker = () => { pick.value = ''; picker.value = true; void countries.load() }
const choose = async () => {
  if (!pick.value || picking.value) return
  picking.value = true
  try {
    adding.value = await payouts.get(pick.value)
    picker.value = false
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) }
  finally { picking.value = false }
}
// Its account is open: it is part of the list now.
const onOpened = async (country: string) => { if (adding.value?.country === country) adding.value = null; await fetchAll() }

const rows = computed(() => {
  const list = setups.value ?? []
  const extra = adding.value
  return extra && !list.some((s) => s.country === extra.country) ? [...list, extra] : list
})
const canAdd = computed(() => allowed.value && !!setups.value && !adding.value)
</script>

<template>
  <section class="overflow-hidden rounded-card bg-surface ring-1 ring-sep" aria-labelledby="acc-h" :aria-busy="allowed && !setups && !loadFailed">
    <header class="flex flex-wrap items-center justify-between gap-4 border-b border-sep p-5">
      <div class="flex min-w-0 flex-1 basis-64 items-start gap-3">
        <span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl bg-tint text-ink-2"><Banknote class="h-5 w-5" aria-hidden /></span>
        <div class="min-w-0">
          <h3 id="acc-h" class="font-semibold">{{ t('org.payouts.countries.title') }}</h3>
          <p class="text-sm text-mute">{{ allowed ? t('org.payouts.countries.intro') : t('org.payouts.setup.ownerOnly') }}</p>
        </div>
      </div>
      <UiAppButton v-if="canAdd" variant="outline" @click="openPicker"><Plus class="h-4 w-4" aria-hidden /> {{ t('org.payouts.countries.add') }}</UiAppButton>
    </header>

    <template v-if="allowed">
      <div v-if="loadFailed" class="flex flex-wrap items-center justify-between gap-3 p-5">
        <p class="text-sm text-mute" role="alert">{{ t('org.payouts.setup.loadError') }}</p>
        <UiAppButton variant="soft" @click="fetchAll"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.payouts.setup.retry') }}</UiAppButton>
      </div>
      <ul v-else-if="setups">
        <li v-for="(s, i) in rows" :key="s.country" :class="i ? 'border-t border-sep' : ''">
          <OrgPayoutCountry :setup="s" :auto-start="restart === s.country || adding?.country === s.country" @opened="onOpened" />
        </li>
      </ul>
      <div v-else class="space-y-2 p-5"><span class="block h-4 w-56 max-w-full animate-pulse rounded bg-line" /><span class="block h-4 w-40 max-w-full animate-pulse rounded bg-line" /></div>
    </template>

    <Teleport to="body">
      <div v-if="picker" class="fixed inset-0 z-[85] grid place-items-end bg-night/50 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pc-h" @click.self="picker = false" @keydown.esc="!listOpen() && (picker = false)">
        <form class="w-full max-w-md rounded-t-panel bg-surface p-6 shadow-lift sm:rounded-panel" @submit.prevent="choose">
          <h2 id="pc-h" class="font-display text-2xl font-semibold">{{ t('org.payouts.countries.add') }}</h2>
          <p class="mt-2 text-sm text-mute">{{ t('org.payouts.countries.pickText') }}</p>
          <div class="mt-5">
            <UiAppSelect v-if="offered.length" v-model="pick" :options="offered" :label="t('org.payouts.countries.country')" :placeholder="t('org.payouts.countries.pick')" :icon="Globe" />
            <p v-else-if="countries.failed.value" class="text-sm text-bad" role="alert">{{ t('org.payouts.countries.loadError') }}</p>
            <span v-else-if="countries.loading.value" class="block h-12 w-full animate-pulse rounded-card bg-line" />
            <p v-else class="text-sm text-mute">{{ t('org.payouts.countries.none') }}</p>
          </div>
          <div class="mt-6 flex gap-3">
            <UiAppButton variant="soft" block :disabled="picking" @click="picker = false">{{ t('common.cancel') }}</UiAppButton>
            <UiAppButton type="submit" block :disabled="!pick || picking">{{ t('org.payouts.countries.next') }}</UiAppButton>
          </div>
        </form>
      </div>
    </Teleport>
  </section>
</template>
