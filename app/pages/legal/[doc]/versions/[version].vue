<script setup lang="ts">
// Any version of a legal document, earlier and announced ones included, so anyone can read exactly what
// they agreed to. The version in force lives at /legal/<doc>, so its own address redirects there.
const route = useRoute()
const localePath = useLocalePath()
const key = () => String(route.params.doc)
const { data: doc, error, refresh } = await useLegalDocument(key, () => String(route.params.version))
if (doc.value && doc.value.version === doc.value.current_version) {
  await navigateTo(localePath(`/legal/${key()}`), { redirectCode: 301, replace: true })
}
const failed = computed(() => !!error.value)
useLegalPageSeo(doc, failed)
</script>

<template>
  <LegalDocumentView v-if="doc" :doc="doc" />
  <LegalMissing v-else :failed="failed" @retry="refresh()" />
</template>
