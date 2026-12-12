<script setup lang="ts">
import { CircleCheck, LinkIcon } from 'lucide-vue-next'
// What the link in the "your account is closed" email opens. Opening it changes nothing, because mail
// apps open links by themselves to check them; the button does.
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const api = useApi()
// The link is as good as a key: it stays out of the Referer header of anything opened from here.
useHead(() => ({ title: `${t('closing.back.title')} · Lykpass`, meta: [{ name: 'referrer', content: 'no-referrer' }] }))
const token = computed(() => String(route.query.token ?? ''))
const state = ref<'ask' | 'kept' | 'gone'>(token.value ? 'ask' : 'gone')
const busy = ref(false)
const problem = ref('')
const keep = async () => {
  busy.value = true
  problem.value = ''
  try {
    await api.post<null>('/account-closure/undo', { token: token.value })
    state.value = 'kept'
  } catch (e) {
    if (isApiError(e) && (e.code === 'KEEP_LINK_INVALID' || e.status === 422)) state.value = 'gone'
    else problem.value = isApiError(e) && e.message ? e.message : t('auth.err.network')
  } finally {
    busy.value = false
    if (state.value !== 'ask') void nextTick(() => document.getElementById('keep-h')?.focus())
  }
}
</script>

<template>
  <EmailShell>
    <template v-if="state === 'ask'">
      <h1 class="text-balance font-display text-3xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-4xl">{{ t('closing.back.title') }}</h1>
      <p class="mt-3 text-pretty text-mute">{{ t('closing.back.body') }}</p>
      <p v-if="problem" class="mt-4 rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ problem }}</p>
      <UiAppButton class="mt-6" size="lg" block :disabled="busy" @click="keep">{{ busy ? t('auth.working') : t('closing.keep') }}</UiAppButton>
      <p class="mt-4 text-pretty text-sm text-mute">{{ t('closing.back.no') }}</p>
    </template>
    <template v-else-if="state === 'kept'">
      <CircleCheck class="h-9 w-9 text-ok" :stroke-width="1.5" aria-hidden />
      <h1 id="keep-h" tabindex="-1" class="mt-4 text-balance font-display text-3xl font-semibold leading-tight outline-none [overflow-wrap:anywhere] sm:text-4xl">{{ t('closing.back.doneTitle') }}</h1>
      <p class="mt-3 text-pretty text-mute">{{ t('closing.back.doneBody') }}</p>
      <UiAppButton class="mt-6" size="lg" block :to="localePath('/auth/login')">{{ t('auth.nav.signIn') }}</UiAppButton>
      <p class="mt-4 text-pretty text-sm text-mute">{{ t('closing.back.notYou') }} <NuxtLink :to="localePath('/auth/forgot')" class="font-medium text-brand-ink underline underline-offset-4">{{ t('closing.back.newPassword') }}</NuxtLink></p>
    </template>
    <template v-else>
      <LinkIcon class="h-8 w-8 text-mute" :stroke-width="1.5" aria-hidden />
      <h1 id="keep-h" tabindex="-1" class="mt-4 text-balance font-display text-3xl font-semibold leading-tight outline-none [overflow-wrap:anywhere]">{{ t('closing.back.goneTitle') }}</h1>
      <p class="mt-3 text-pretty text-mute">{{ t('closing.back.goneBody') }}</p>
      <UiAppButton class="mt-6" size="lg" variant="soft" block :to="localePath('/auth/login')">{{ t('auth.nav.signIn') }}</UiAppButton>
    </template>
  </EmailShell>
</template>
