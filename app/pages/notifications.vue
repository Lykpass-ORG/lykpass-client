<script setup lang="ts">
// Everything the bell has said, a page at a time (see <NotificationsAll>). Signed in only.
definePageMeta({ layout: 'me' })
const { t } = useI18n()
useHead(() => ({ title: `${t('notifications.title')} · Lykpass` }))
const auth = useAuth()
const localePath = useLocalePath()
const route = useRoute()
const ready = ref(false)
onMounted(async () => {
  await auth.restore()
  if (!auth.signedIn.value) return navigateTo({ path: localePath('/auth/login'), query: { next: route.fullPath } }, { replace: true })
  ready.value = true
})
</script>

<template>
  <div class="max-w-[52rem] space-y-5 px-4 pb-12 pt-6 max-lg:mx-auto sm:space-y-6 sm:px-8 sm:pb-16 sm:pt-8 lg:pt-10">
    <header class="min-w-0">
      <h1 class="font-display text-4xl font-semibold leading-none [overflow-wrap:anywhere] sm:text-5xl">{{ t('notifications.title') }}</h1>
      <p class="mt-1 max-w-2xl text-mute">{{ t('notifications.all.intro') }}</p>
    </header>
    <div v-if="!ready" class="h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />
    <NotificationsAll v-else :enabled="ready && auth.signedIn.value" />
  </div>
</template>
