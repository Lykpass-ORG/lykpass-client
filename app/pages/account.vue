<script setup lang="ts">
const { t } = useI18n()
useHead(() => ({ title: `${t('account.title')} · Lykpass` }))
</script>
<template><div class="mx-auto max-w-3xl px-5 pt-10 sm:px-8"><SettingsTabs scope="attendee" /></div></template>
