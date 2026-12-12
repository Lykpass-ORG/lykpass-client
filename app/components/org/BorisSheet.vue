<script setup lang="ts">
// The sheet only: it opens from the header's Boris button and the command palette, never from a floating button.
const open = useBorisOpen()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
// On a phone the keyboard lies over the page: the sheet ends above it, with the message still in view.
const { style } = useVisibleArea(open)
watch(open, (v) => { if (import.meta.client) document.body.style.overflow = v ? 'hidden' : '' })
onMounted(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && open.value) open.value = false }; document.addEventListener('keydown', k); onBeforeUnmount(() => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }) })
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="fixed inset-x-0 top-0 z-[80] h-dvh" :style="style" role="dialog" aria-modal="true" aria-label="Boris">
        <div class="absolute inset-0 bg-night/35 backdrop-blur-[2px]" aria-hidden="true" @click="open = false" />
        <div ref="panel" class="sheet-panel absolute inset-x-0 bottom-0 top-3 overflow-hidden rounded-t-panel shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:w-[26rem] sm:rounded-panel" tabindex="-1"><OrgBorisPanel @close="open = false" /></div>
      </div>
    </Transition>
  </Teleport>
</template>
