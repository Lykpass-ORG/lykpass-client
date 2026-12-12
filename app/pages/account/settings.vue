<script setup lang="ts">
definePageMeta({ layout: 'me' })
const { t } = useI18n()
useHead(() => ({ title: `${t('account.title')} · Lykpass` }))
</script>

<template>
  <div class="px-5 pb-16 pt-8 sm:px-8 lg:pt-10 lg:[&>div]:mx-0"><SettingsTabs scope="attendee" /></div>
</template>
