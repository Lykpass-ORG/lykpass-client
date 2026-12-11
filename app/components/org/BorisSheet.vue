<script setup lang="ts">
// `lift` raises the floating button above a page's own bottom bar (the event wizard), so it never covers that bar's buttons.
// `noLauncher` leaves the floating button out where the page has its own Boris button (the wizard's header),
// so nothing floats over the form.
defineProps<{ lift?: boolean; noLauncher?: boolean }>()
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
    <button v-if="!open && !drawer && !noLauncher" type="button" :class="lift ? 'bottom-[5.5rem]' : 'bottom-5'" class="fixed right-4 z-40 inline-flex items-center gap-2.5 rounded-ctl bg-surface py-2 pl-2 pr-5 text-[0.95rem] font-semibold shadow-lift ring-1 ring-sep transition-transform active:scale-95 max-sm:rounded-full max-sm:p-1.5 sm:right-6" aria-haspopup="dialog" @click="open = true">
      <span class="grid h-10 w-10 place-items-center rounded-full bg-tint"><BrandBoris :size="30" /></span> <span class="max-sm:sr-only">{{ t('org.boris.ask') }}</span>
    </button>
    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="open" class="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Boris">
          <div class="absolute inset-0 bg-night/35 backdrop-blur-[2px]" aria-hidden="true" @click="open = false" />
          <div ref="panel" class="sheet-panel absolute inset-x-0 bottom-0 top-3 overflow-hidden rounded-t-panel shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:w-[26rem] sm:rounded-panel" tabindex="-1"><OrgBorisPanel @close="open = false" /></div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
