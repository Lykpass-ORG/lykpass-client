<script setup lang="ts">
import { CircleCheck, LinkIcon, MailX } from 'lucide-vue-next'
import type { ApiEmailPreferences, UnsubscribeReason } from '~/utils/api'

/**
 * What the two links under every marketing email open: leave (or come back to) an organizer's emails,
 * without signing in. Opening the page changes nothing, because mail apps open links by themselves to
 * check them; one press does. Then, and only then, an optional "why".
 */
const props = defineProps<{ intent: 'unsubscribe' | 'preferences' }>()
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const api = useMarketingApi()
const token = computed(() => String(route.query.token ?? ''))
const sample = computed(() => route.query.sample !== undefined)

const prefs = ref<ApiEmailPreferences | null>(null)
const loading = ref(true)
const problem = ref('')
const broken = ref(false)
const say = (e: unknown) => (isApiError(e) && e.message ? e.message : t('auth.err.network'))
const load = async () => {
  loading.value = true
  problem.value = ''
  broken.value = false
  if (sample.value) { loading.value = false; return }
  try { prefs.value = await api.preferences(token.value) } catch (e) {
    broken.value = isApiError(e) && e.status >= 400 && e.status < 500 && e.status !== 429
    problem.value = broken.value ? t('mkt.manage.badLink') : say(e)
  } finally { loading.value = false }
}
onMounted(load)

const busy = ref<'one' | 'all' | 'undo' | ''>('')
/** They left just now, on this page. */
const leftAll = ref(false)
const act = async (what: 'one' | 'all' | 'undo') => {
  busy.value = what
  problem.value = ''
  try {
    prefs.value = what === 'undo' ? await api.undo(token.value) : await api.unsubscribe(token.value, what === 'all' ? 'ALL' : 'ORGANIZER')
    leftAll.value = what === 'all'
    reason.value = null
    nextTick(() => document.getElementById('mail-h')?.focus())
  } catch (e) { problem.value = say(e) } finally { busy.value = '' }
}

const reasons: UnsubscribeReason[] = ['TOO_MANY', 'NOT_RELEVANT', 'NEVER_ASKED', 'MOVED_AWAY', 'OTHER']
const reason = ref<UnsubscribeReason | null>(null)
const tell = async (r: UnsubscribeReason) => {
  const before = reason.value
  reason.value = r
  try { await api.reason(token.value, r) } catch { reason.value = before }
}
</script>

<template>
  <EmailShell :logo="prefs?.organizer.logo_url" :name="prefs?.organizer.name">
    <div v-if="loading" class="space-y-3" aria-busy="true" :aria-label="t('common.loading')"><div class="skel h-9 w-3/4 rounded-ctl" /><div class="skel h-16 rounded-ctl" /><div class="skel h-12 rounded-ctl" /></div>

    <template v-else-if="sample">
      <h1 class="font-display text-3xl font-semibold">{{ t('mkt.manage.sampleTitle') }}</h1>
      <p class="mt-2 text-mute">{{ t('mkt.manage.sampleBody') }}</p>
    </template>

    <template v-else-if="!prefs">
      <LinkIcon class="h-8 w-8 text-mute" :stroke-width="1.5" aria-hidden />
      <h1 class="mt-4 font-display text-3xl font-semibold">{{ broken ? t('mkt.manage.badTitle') : t('mkt.loadFailed') }}</h1>
      <p class="mt-2 text-mute" role="alert">{{ problem }}</p>
      <UiAppButton v-if="!broken" class="mt-6" size="lg" block @click="load">{{ t('common.retry') }}</UiAppButton>
      <p v-else class="mt-4 text-sm text-mute">{{ t('mkt.manage.badHelp') }} <NuxtLink :to="localePath('/support')" class="font-medium text-brand-ink underline underline-offset-4">{{ t('auth.footer.help') }}</NuxtLink></p>
    </template>

    <template v-else-if="prefs.subscribed">
      <h1 id="mail-h" tabindex="-1" class="text-balance font-display text-3xl font-semibold leading-tight outline-none [overflow-wrap:anywhere] sm:text-4xl">{{ intent === 'unsubscribe' ? t('mkt.manage.leaveTitle', { name: prefs.organizer.name }) : t('mkt.manage.prefsTitle') }}</h1>
      <p class="mt-3 text-pretty text-mute [overflow-wrap:anywhere]">{{ t(intent === 'unsubscribe' ? 'mkt.manage.leaveBody' : 'mkt.manage.prefsBody', { name: prefs.organizer.name, email: prefs.email }) }}</p>
      <div class="mt-6 space-y-2.5">
        <UiAppButton size="lg" block :disabled="!!busy" @click="act('one')"><MailX class="h-4 w-4 shrink-0" aria-hidden /> {{ busy === 'one' ? t('auth.working') : t('mkt.manage.leave') }}</UiAppButton>
        <UiAppButton v-if="prefs.others" size="lg" variant="soft" block :disabled="!!busy" @click="act('all')">{{ busy === 'all' ? t('auth.working') : t('mkt.manage.leaveAll', { n: prefs.others + 1 }) }}</UiAppButton>
      </div>
      <p class="mt-4 text-sm text-mute">{{ t('mkt.manage.ticketsStay') }}</p>
    </template>

    <template v-else>
      <CircleCheck class="h-9 w-9 text-ok" :stroke-width="1.5" aria-hidden />
      <h1 id="mail-h" tabindex="-1" class="mt-4 font-display text-3xl font-semibold leading-tight outline-none sm:text-4xl">{{ t('mkt.manage.doneTitle') }}</h1>
      <p class="mt-3 text-pretty text-mute [overflow-wrap:anywhere]" role="status">{{ leftAll ? t('mkt.manage.doneAll', { email: prefs.email }) : t('mkt.manage.doneBody', { name: prefs.organizer.name, email: prefs.email }) }}</p>
      <p class="mt-2 text-sm text-mute">{{ t('mkt.manage.ticketsStay') }}</p>
      <div v-if="prefs.can_undo || prefs.others" class="mt-5 flex flex-wrap gap-2">
        <UiAppButton v-if="prefs.can_undo" variant="outline" :disabled="!!busy" @click="act('undo')">{{ busy === 'undo' ? t('auth.working') : t('mkt.manage.undo') }}</UiAppButton>
        <UiAppButton v-if="prefs.others" variant="soft" class="!whitespace-normal" :disabled="!!busy" @click="act('all')">{{ busy === 'all' ? t('auth.working') : t('mkt.manage.leaveOthers', { n: prefs.others }, prefs.others) }}</UiAppButton>
      </div>
      <p v-else-if="!leftAll" class="mt-5 text-sm"><NuxtLink :to="localePath(`/organizers/${prefs.organizer.id}`)" class="font-medium text-brand-ink underline underline-offset-4">{{ t('mkt.manage.comeBack') }}</NuxtLink></p>
      <fieldset v-if="prefs.can_undo" class="mt-7 border-t border-line pt-6">
        <legend class="float-left text-sm font-medium">{{ t('mkt.manage.why') }} <span class="font-normal text-mute">{{ t('auth.optional') }}</span></legend>
        <div class="clear-both flex flex-wrap gap-2 pt-3">
          <button v-for="r in reasons" :key="r" type="button" :aria-pressed="reason === r" class="min-h-11 rounded-ctl px-3.5 py-2 text-left text-sm font-medium ring-1 transition-colors" :class="reason === r ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-line hover:bg-tint'" @click="tell(r)">{{ t(`mkt.reasons.${r}`) }}</button>
        </div>
        <p class="mt-3 min-h-5 text-sm text-mute" aria-live="polite">{{ reason ? t('mkt.manage.thanks') : '' }}</p>
      </fieldset>
    </template>
    <p v-if="problem && prefs" class="mt-4 rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ problem }}</p>
  </EmailShell>
</template>
