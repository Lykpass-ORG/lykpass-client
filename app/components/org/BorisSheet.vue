<script setup lang="ts">
const { t } = useI18n()
const open = useBorisOpen()
const drawer = useState('org-drawer', () => false)
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
watch(open, (v) => { if (import.meta.client) document.body.style.overflow = v ? 'hidden' : '' })
onMounted(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && open.value) open.value = false }; document.addEventListener('keydown', k); onBeforeUnmount(() => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }) })
</script>

<template>
  <div>
    <button v-if="!open && !drawer" type="button" class="fixed bottom-5 right-4 z-40 inline-flex items-center gap-2.5 rounded-full bg-surface py-2 pl-2 pr-5 text-[0.95rem] font-semibold shadow-lift ring-1 ring-sep transition-transform hover:-translate-y-0.5 active:scale-95 sm:right-6" aria-haspopup="dialog" @click="open = true">
      <span class="grid h-10 w-10 place-items-center rounded-full bg-tint"><BrandBoris :size="30" /></span> {{ t('org.boris.ask') }}
    </button>
    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="open" class="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Boris">
          <div class="absolute inset-0 bg-night/35 backdrop-blur-[2px]" aria-hidden="true" @click="open = false" />
          <div ref="panel" class="sheet-panel absolute inset-x-0 bottom-0 top-3 overflow-hidden rounded-t-[28px] shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:w-[26rem] sm:rounded-[28px]" tabindex="-1"><OrgBorisPanel @close="open = false" /></div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
