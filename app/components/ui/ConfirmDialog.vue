<script setup lang="ts">
import type { Component } from 'vue'
/**
 * "Are you sure?" for actions that can't be undone with a tap. The parent does the work on `confirm`
 * and closes the dialog when it is finished; while `busy`, it can't be dismissed.
 */
const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(defineProps<{ title: string; body?: string; confirmLabel: string; cancelLabel?: string; busy?: boolean; icon?: Component; tone?: 'neutral' | 'bad' }>(), { body: '', cancelLabel: undefined, busy: false, icon: undefined, tone: 'bad' })
const emit = defineEmits<{ confirm: [] }>()
const { t } = useI18n()
const id = useId()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
const close = () => { if (!props.busy) open.value = false }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
watch(open, (v) => { if (v) document.addEventListener('keydown', onKey); else document.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="confirm">
      <div v-if="open" class="fixed inset-0 z-[140] grid place-items-end p-3 sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" :aria-labelledby="`${id}-t`" :aria-describedby="body ? `${id}-b` : undefined">
        <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="close" />
        <div ref="panel" tabindex="-1" class="confirm-panel relative w-full rounded-[28px] bg-surface p-6 text-center text-ink shadow-lift sm:max-w-sm">
          <span v-if="icon" class="mx-auto grid h-12 w-12 place-items-center rounded-full" :class="tone === 'bad' ? 'bg-bad-tint text-bad' : 'bg-tint-2 text-brand-ink'"><component :is="icon" class="h-[1.35rem] w-[1.35rem]" aria-hidden /></span>
          <h2 :id="`${id}-t`" class="font-display text-2xl font-bold [overflow-wrap:anywhere]" :class="icon ? 'mt-4' : ''">{{ title }}</h2>
          <p v-if="body" :id="`${id}-b`" class="mt-2 text-sm text-mute">{{ body }}</p>
          <div class="mt-6 flex flex-col-reverse gap-2.5">
            <UiAppButton variant="soft" size="lg" block :disabled="busy" data-autofocus @click="close">{{ cancelLabel ?? t('common.cancel') }}</UiAppButton>
            <UiAppButton :variant="tone === 'bad' ? 'night' : 'brand'" size="lg" block :disabled="busy" @click="emit('confirm')">{{ busy ? t('auth.working') : confirmLabel }}</UiAppButton>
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
