<script setup lang="ts">
definePageMeta({ layout: 'me' })
const { t } = useI18n()
useHead(() => ({ title: `${t('account.title')} · Lykpass` }))
</script>

<template>
  <div class="px-4 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-8 lg:pt-10 lg:[&>div]:mx-0"><SettingsTabs scope="attendee" /></div>
</template>
