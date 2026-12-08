<script setup lang="ts">
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.settings')} · Lykpass` }))
</script>
<template><SettingsTabs scope="org" /></template>
