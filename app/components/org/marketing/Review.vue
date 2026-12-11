<script setup lang="ts">
import { Send, TriangleAlert } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
import type { ApiMarketingSender } from '~/utils/api'

/** The last look before an email goes to everyone chosen. While `busy` it can't be dismissed; a failure stays on it. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ event: LykEvent; subject: string; sender: ApiMarketingSender; audience: string; size: number; plan: string; late: boolean; busy: boolean; error: string }>()
const emit = defineEmits<{ approve: [] }>()
const { t } = useI18n()
const id = useId()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
const close = () => { if (!props.busy) open.value = false }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
watch(open, (v) => { if (v) document.addEventListener('keydown', onKey); else document.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
const rows = computed(() => [
  { k: 'event', v: props.event.title }, { k: 'subject', v: props.subject }, { k: 'from', v: props.sender.from_name },
  { k: 'to', v: `${t('mkt.audience.people', { n: fmtNumber(props.size) }, props.size)} · ${props.audience}` }, { k: 'when', v: props.plan },
])
</script>

<template>
  <Teleport to="body">
    <Transition name="review">
      <div v-if="open" class="fixed inset-0 z-[140] grid place-items-end sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" :aria-labelledby="`${id}-t`" :aria-describedby="`${id}-b`">
        <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="close" />
        <div ref="panel" tabindex="-1" class="review-panel relative flex max-h-[92dvh] w-full min-w-0 flex-col overflow-hidden rounded-t-panel bg-surface text-ink shadow-lift sm:max-w-lg sm:rounded-panel">
          <!-- Only the facts scroll: the buttons stay in reach on a small or sideways phone. -->
          <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 sm:pb-4">
            <h2 :id="`${id}-t`" class="font-display text-2xl font-semibold sm:text-3xl">{{ t('mkt.review.title', { n: fmtNumber(size) }, size) }}</h2>
            <dl class="mt-4 divide-y divide-sep text-sm">
              <div v-for="r in rows" :key="r.k" class="grid gap-x-4 py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)]"><dt class="text-mute">{{ t(`mkt.review.${r.k}`) }}</dt><dd class="font-medium [overflow-wrap:anywhere]">{{ r.v }}</dd></div>
            </dl>
            <p v-if="late" class="mt-3 flex items-start gap-2 rounded-card bg-warn-tint p-3 text-sm text-warn"><TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('mkt.plan.late') }}</p>
            <p :id="`${id}-b`" class="mt-3 text-sm text-mute">{{ t('mkt.review.note') }}</p>
          </div>
          <div class="shrink-0 border-t border-sep p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
            <p v-if="error" class="mb-3 rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ error }}</p>
            <div class="flex flex-col-reverse gap-2.5 sm:grid sm:grid-cols-2">
              <UiAppButton variant="soft" size="lg" block :disabled="busy" data-autofocus @click="close">{{ t('common.back') }}</UiAppButton>
              <UiAppButton size="lg" block :disabled="busy" @click="emit('approve')"><Send class="h-4 w-4 shrink-0" aria-hidden /> {{ busy ? t('auth.working') : t('mkt.review.approve') }}</UiAppButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.review-enter-active, .review-leave-active { transition: opacity 0.2s ease; }
.review-enter-active .review-panel, .review-leave-active .review-panel { transition: transform 0.32s var(--ease-out-expo); }
.review-enter-from, .review-leave-to { opacity: 0; }
.review-enter-from .review-panel, .review-leave-to .review-panel { transform: translateY(16px); }
@media (prefers-reduced-motion: reduce) { .review-enter-active .review-panel, .review-leave-active .review-panel { transition: none; transform: none; } }
</style>
