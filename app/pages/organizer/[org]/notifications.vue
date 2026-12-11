<script setup lang="ts">
// Everything the bell has said in this organizer, a page at a time (see <NotificationsAll>).
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('notifications.title')} · Lykpass` }))
const auth = useAuth()
const ready = ref(false)
onMounted(async () => { await auth.restore(); ready.value = true })
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <header class="min-w-0">
      <h2 class="font-display text-3xl font-semibold">{{ t('notifications.title') }}</h2>
      <p class="mt-1 max-w-2xl text-mute">{{ t('notifications.all.introOrg') }}</p>
    </header>
    <NotificationsAll :enabled="ready && auth.signedIn.value" />
  </div>
</template>
