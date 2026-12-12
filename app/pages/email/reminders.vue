<script setup lang="ts">
import { BellOff, CircleCheck, LinkIcon } from 'lucide-vue-next'
import type { ApiReminderChoice } from '~/utils/api'

/**
 * What the link in a guest's event reminder opens: no more of them, or back again, without signing in.
 * Opening it changes nothing, because mail apps open links by themselves to check them; a press does.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const api = useApi()
// The link is as good as a key: it stays out of the Referer header of anything opened from here.
useHead(() => ({ title: `${t('reminderMail.title')} · Lykpass`, meta: [{ name: 'referrer', content: 'no-referrer' }] }))

const token = computed(() => String(route.query.token ?? ''))
const choice = ref<ApiReminderChoice | null>(null)
const loading = ref(true)
const busy = ref(false)
const problem = ref('')
const broken = ref(false)
/** They came back just now, on this page. */
const resumed = ref(false)
const say = (e: unknown) => (isApiError(e) && e.message ? e.message : t('auth.err.network'))
const ask = async (what: 'choice' | 'stop' | 'resume') => (await api.post<ApiReminderChoice>(`/reminders/${what}`, { token: token.value })).data

const load = async () => {
  loading.value = true
  problem.value = ''
  broken.value = false
  try { choice.value = await ask('choice') } catch (e) {
    broken.value = isApiError(e) && e.status >= 400 && e.status < 500 && e.status !== 429
    problem.value = broken.value ? t('reminderMail.badLink') : say(e)
  } finally { loading.value = false }
}
onMounted(load)

const act = async (what: 'stop' | 'resume') => {
  busy.value = true
  problem.value = ''
  try {
    choice.value = await ask(what)
    resumed.value = what === 'resume'
    nextTick(() => document.getElementById('mail-h')?.focus())
  } catch (e) { problem.value = say(e) } finally { busy.value = false }
}
</script>

<template>
  <EmailShell>
    <div v-if="loading" class="space-y-3" aria-busy="true" :aria-label="t('common.loading')"><div class="skel h-9 w-3/4 rounded-ctl" /><div class="skel h-16 rounded-ctl" /><div class="skel h-12 rounded-ctl" /></div>

    <template v-else-if="!choice">
      <LinkIcon class="h-8 w-8 text-mute" :stroke-width="1.5" aria-hidden />
      <h1 class="mt-4 font-display text-3xl font-semibold">{{ broken ? t('mkt.manage.badTitle') : t('mkt.loadFailed') }}</h1>
      <p class="mt-2 text-mute" role="alert">{{ problem }}</p>
      <UiAppButton v-if="!broken" class="mt-6" size="lg" block @click="load">{{ t('common.retry') }}</UiAppButton>
      <p v-else class="mt-4 text-sm text-mute">{{ t('mkt.manage.badHelp') }} <NuxtLink :to="localePath('/support')" class="font-medium text-brand-ink underline underline-offset-4">{{ t('auth.footer.help') }}</NuxtLink></p>
    </template>

    <template v-else-if="choice.reminders">
      <CircleCheck v-if="resumed" class="mb-4 h-9 w-9 text-ok" :stroke-width="1.5" aria-hidden />
      <h1 id="mail-h" tabindex="-1" class="text-balance font-display text-3xl font-semibold leading-tight outline-none [overflow-wrap:anywhere] sm:text-4xl">{{ resumed ? t('reminderMail.onTitle') : t('reminderMail.stopTitle') }}</h1>
      <p class="mt-3 text-pretty text-mute [overflow-wrap:anywhere]" :role="resumed ? 'status' : undefined">{{ t(resumed ? 'reminderMail.onBody' : 'reminderMail.stopBody', { email: choice.email }) }}</p>
      <UiAppButton class="mt-6 !whitespace-normal" size="lg" :variant="resumed ? 'outline' : undefined" block :disabled="busy" @click="act('stop')"><BellOff class="h-4 w-4 shrink-0" aria-hidden /> {{ busy ? t('auth.working') : t('reminderMail.stop') }}</UiAppButton>
      <p class="mt-4 text-sm text-mute">{{ t('reminderMail.ticketsStay') }}</p>
    </template>

    <template v-else>
      <CircleCheck class="h-9 w-9 text-ok" :stroke-width="1.5" aria-hidden />
      <h1 id="mail-h" tabindex="-1" class="mt-4 text-balance font-display text-3xl font-semibold leading-tight outline-none [overflow-wrap:anywhere] sm:text-4xl">{{ t('reminderMail.offTitle') }}</h1>
      <p class="mt-3 text-pretty text-mute [overflow-wrap:anywhere]" role="status">{{ t('reminderMail.offBody', { email: choice.email }) }}</p>
      <p class="mt-2 text-sm text-mute">{{ t('reminderMail.ticketsStay') }}</p>
      <UiAppButton class="mt-5 !whitespace-normal" variant="outline" :disabled="busy" @click="act('resume')">{{ busy ? t('auth.working') : t('reminderMail.resume') }}</UiAppButton>
    </template>
    <p v-if="problem && choice" class="mt-4 rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ problem }}</p>
  </EmailShell>
</template>
