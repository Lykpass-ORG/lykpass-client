<script setup lang="ts">
import { LogOut } from 'lucide-vue-next'
/** "Sign out?" confirmation. Signs out itself, then tells the parent so it can decide where to go next. */
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ done: [] }>()
const { t } = useI18n()
const auth = useAuth()
const panel = ref<HTMLElement | null>(null)
const busy = ref(false)
useFocusTrap(panel, open)
const close = () => { if (!busy.value) open.value = false }
const confirm = async () => {
  if (busy.value) return
  busy.value = true
  try { await auth.logout() } finally { busy.value = false; open.value = false }
  emit('done')
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
watch(open, (v) => { if (v) document.addEventListener('keydown', onKey); else document.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="confirm">
      <div v-if="open" class="fixed inset-0 z-[140] grid place-items-end p-3 sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="so-title" aria-describedby="so-body">
        <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="close" />
        <div ref="panel" tabindex="-1" class="confirm-panel relative max-h-full w-full min-w-0 overflow-y-auto rounded-panel bg-surface p-5 text-center text-ink shadow-lift sm:max-w-sm sm:p-6">
          <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-bad-tint text-bad"><LogOut class="h-[1.35rem] w-[1.35rem]" aria-hidden /></span>
          <h2 id="so-title" class="mt-4 text-balance font-display text-[1.375rem] font-semibold leading-tight sm:text-2xl">{{ t('auth.signOutConfirm.title') }}</h2>
          <p id="so-body" class="mt-2 text-sm text-mute">{{ t('auth.signOutConfirm.body') }}</p>
          <div class="mt-6 flex flex-col-reverse gap-2.5">
            <UiAppButton variant="soft" size="lg" block :disabled="busy" @click="close">{{ t('common.cancel') }}</UiAppButton>
            <UiAppButton variant="night" size="lg" block :disabled="busy" data-autofocus @click="confirm">{{ busy ? t('auth.working') : t('auth.signOut') }}</UiAppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.confirm-enter-active, .confirm-leave-active { transition: opacity 0.2s ease; }
.confirm-enter-active .confirm-panel, .confirm-leave-active .confirm-panel { transition: transform 0.32s var(--ease-out-expo), opacity 0.2s ease; }
.confirm-enter-from, .confirm-leave-to { opacity: 0; }
.confirm-enter-from .confirm-panel, .confirm-leave-to .confirm-panel { transform: translateY(12px) scale(0.97); }
@media (prefers-reduced-motion: reduce) { .confirm-enter-active .confirm-panel, .confirm-leave-active .confirm-panel { transition: opacity 0.2s linear; transform: none; } }
</style>
