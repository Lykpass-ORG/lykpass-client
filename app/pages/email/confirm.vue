<script setup lang="ts">
import { CircleCheck, MailCheck } from 'lucide-vue-next'
import type { ApiEmailPreferences } from '~/utils/api'

/*
 * The second half of a double opt-in: the link in the "Is this you?" email. Opening it isn't a yes (mail
 * apps open links by themselves); pressing the button is.
 */
const { t } = useI18n()
useHead(() => ({ title: `${t('mkt.confirm.title')} · Lykpass`, meta: [{ name: 'referrer', content: 'no-referrer' }] }))
const localePath = useLocalePath()
const route = useRoute()
const api = useMarketingApi()
const sample = computed(() => route.query.sample !== undefined)
const done = ref<ApiEmailPreferences | null>(null)
const busy = ref(false)
const problem = ref('')
const confirm = async () => {
  busy.value = true
  problem.value = ''
  try {
    done.value = await api.confirm(String(route.query.token ?? ''))
    nextTick(() => document.getElementById('conf-h')?.focus())
  } catch (e) { problem.value = isApiError(e) && e.code === 'VALIDATION_ERROR' ? t('mkt.manage.badLink') : isApiError(e) && e.message ? e.message : t('auth.err.network') } finally { busy.value = false }
}
</script>

<template>
  <EmailShell :name="done?.organizer.name" :logo="done?.organizer.logo_url">
    <template v-if="sample"><h1 class="font-display text-3xl font-semibold">{{ t('mkt.manage.sampleTitle') }}</h1><p class="mt-2 text-mute">{{ t('mkt.manage.sampleBody') }}</p></template>
    <template v-else-if="done">
      <CircleCheck class="h-9 w-9 text-ok" :stroke-width="1.5" aria-hidden />
      <h1 id="conf-h" tabindex="-1" class="mt-4 font-display text-3xl font-semibold leading-tight outline-none sm:text-4xl">{{ t('mkt.confirm.doneTitle') }}</h1>
      <p class="mt-3 text-pretty text-mute [overflow-wrap:anywhere]" role="status">{{ t('mkt.confirm.doneBody', { name: done.organizer.name, email: done.email }) }}</p>
      <UiAppButton :to="localePath(`/organizers/${done.organizer.id}`)" size="lg" variant="night" block class="mt-6">{{ t('mkt.confirm.events') }}</UiAppButton>
    </template>
    <template v-else>
      <MailCheck class="h-9 w-9 text-brand-ink" :stroke-width="1.5" aria-hidden />
      <h1 class="mt-4 font-display text-3xl font-semibold leading-tight sm:text-4xl">{{ t('mkt.confirm.title') }}</h1>
      <p class="mt-3 text-pretty text-mute">{{ t('mkt.confirm.body') }}</p>
      <p v-if="problem" class="mt-4 rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ problem }}</p>
      <UiAppButton size="lg" block class="mt-6" :disabled="busy" @click="confirm">{{ busy ? t('auth.working') : t('mkt.confirm.yes') }}</UiAppButton>
      <p class="mt-4 text-sm text-mute">{{ t('mkt.confirm.no') }}</p>
    </template>
  </EmailShell>
</template>
