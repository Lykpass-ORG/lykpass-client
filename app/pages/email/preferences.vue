<script setup lang="ts">
const { t } = useI18n()
useHead(() => ({ title: `${t('mkt.manage.prefsTitle')} · Lykpass`, meta: [{ name: 'referrer', content: 'no-referrer' }] }))
</script>

<template><EmailManage intent="preferences" /></template>
