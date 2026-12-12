<script setup lang="ts">
import { MailCheck } from 'lucide-vue-next'
const { t } = useI18n()
const localePath = useLocalePath()
useHead(() => ({ title: `${t('closing.closed.title')} · Lykpass` }))
// Shown once, right after closing. Opened any other way there is nothing to say here.
const closed = useClosedAccount()
if (!closed.value) await navigateTo(localePath('/'), { replace: true })
const day = computed(() => (closed.value ? fmtDate(closed.value.erase_after, { day: 'numeric', month: 'long', year: 'numeric' }) : ''))
</script>

<template>
  <EmailShell v-if="closed">
    <MailCheck class="h-9 w-9 text-ok" :stroke-width="1.5" aria-hidden />
    <h1 class="mt-4 text-balance font-display text-3xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-4xl">{{ t('closing.closed.title') }}</h1>
    <p class="mt-3 text-pretty text-mute [overflow-wrap:anywhere]">{{ t('closing.closed.body', { email: closed.email }) }}</p>
    <p class="mt-3 text-pretty text-mute">{{ t('closing.closed.undo', { date: day }) }}</p>
    <UiAppButton class="mt-6" size="lg" variant="soft" block :to="localePath('/')">{{ t('closing.closed.home') }}</UiAppButton>
  </EmailShell>
</template>
