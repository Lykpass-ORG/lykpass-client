<script setup lang="ts">
const { t } = useI18n()
// The link is as good as a key: it stays out of the Referer header of anything opened from here.
useHead(() => ({ title: `${t('mkt.manage.leave')} · Lykpass`, meta: [{ name: 'referrer', content: 'no-referrer' }] }))
</script>

<template><EmailManage intent="unsubscribe" /></template>
