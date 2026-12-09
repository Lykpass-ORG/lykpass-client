<script setup lang="ts">
// The single place the app's confirmation dialog is rendered. See useConfirm().
const { current, open, answer } = useConfirm()
const shown = computed({ get: () => open.value, set: (v) => { if (!v) answer(false) } })
</script>

<template>
  <UiConfirmDialog v-model:open="shown" :title="current?.title ?? ''" :body="current?.body" :confirm-label="current?.confirmLabel ?? ''" :cancel-label="current?.cancelLabel" :icon="current?.icon" :tone="current?.tone" @confirm="answer(true)" />
</template>
