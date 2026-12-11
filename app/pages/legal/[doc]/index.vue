<script setup lang="ts">
// The version of a legal document in force now: /legal/terms, /legal/privacy-policy, /legal/payout-terms…
const route = useRoute()
const { data: doc, error, refresh } = await useLegalDocument(() => String(route.params.doc), () => undefined)
const failed = computed(() => !!error.value)
useLegalPageSeo(doc, failed)
</script>

<template>
  <LegalDocumentView v-if="doc" :doc="doc" />
  <LegalMissing v-else :failed="failed" @retry="refresh()" />
</template>
