<script setup lang="ts">
import { Check, Shuffle } from 'lucide-vue-next'
/**
 * Choose an avatar: tap one to preview it, then "Use this avatar". Nothing changes until that button,
 * so the dialog is its own confirmation step.
 */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ current?: string | null; name?: string | null; busy?: boolean }>()
const emit = defineEmits<{ save: [key: string] }>()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
const picked = ref('')
watch(open, (v) => { if (v) picked.value = props.current ?? '' })
const close = () => { if (!props.busy) open.value = false }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
watch(open, (v) => { if (v) document.addEventListener('keydown', onKey); else document.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
const shuffle = () => {
  const others = avatarKeys.filter((k) => k !== picked.value)
  picked.value = others[Math.floor(Math.random() * others.length)]!
}
const changed = computed(() => !!picked.value && picked.value !== (props.current ?? ''))
</script>

<template>
  <Teleport to="body">
    <Transition name="picker">
      <div v-if="open" class="fixed inset-0 z-[130] grid place-items-end p-3 sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="av-t" aria-describedby="av-s">
        <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="close" />
        <div ref="panel" tabindex="-1" class="picker-panel relative flex max-h-full w-full min-w-0 flex-col rounded-panel bg-surface text-ink shadow-lift sm:max-w-md">
          <div class="flex items-center gap-4 p-5 pb-4 sm:p-6 sm:pb-4">
            <UiAvatar :avatar="picked" :name="name" class="h-16 w-16 text-2xl ring-4 ring-tint-2" />
            <div class="min-w-0"><h2 id="av-t" class="font-display text-[1.375rem] font-semibold leading-tight sm:text-2xl">{{ t('settings.avatar.pickTitle') }}</h2><p id="av-s" class="mt-1 text-sm text-mute">{{ t('settings.avatar.pickSub') }}</p></div>
          </div>
          <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-1 sm:px-6">
            <section v-for="g in avatarGroups" :key="g.id" role="radiogroup" :aria-labelledby="`av-${g.id}`">
              <h3 :id="`av-${g.id}`" class="text-xs font-semibold text-mute">{{ t(`settings.avatar.${g.id}`) }}</h3>
              <div class="mt-2 grid grid-cols-5 gap-2.5 sm:grid-cols-6">
                <button v-for="(k, i) in g.keys" :key="k" type="button" role="radio" :aria-checked="picked === k" :aria-label="t('settings.avatar.option', { group: t(`settings.avatar.${g.id}`), n: i + 1 })" class="relative aspect-square min-w-0 rounded-full outline-none transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface" :class="picked === k ? 'ring-[3px] ring-brand ring-offset-2 ring-offset-surface' : ''" @click="picked = k">
                  <img :src="`/avatars/${k}.svg`" alt="" class="h-full w-full rounded-full ring-1 ring-line" loading="lazy" draggable="false">
                  <span v-if="picked === k" class="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-brand text-on-brand ring-2 ring-surface"><Check class="h-3 w-3" aria-hidden /></span>
                </button>
              </div>
            </section>
            <button type="button" class="inline-flex items-center gap-2 rounded-ctl bg-tint px-3.5 py-2 text-sm font-semibold hover:bg-tint-2 active:bg-tint-2 max-sm:min-h-10" @click="shuffle"><Shuffle class="h-4 w-4" aria-hidden /> {{ t('settings.avatar.shuffle') }}</button>
          </div>
          <div class="flex flex-col-reverse gap-2.5 p-5 pt-4 sm:flex-row sm:p-6 sm:pt-4">
            <UiAppButton variant="soft" block :disabled="busy" @click="close">{{ t('common.cancel') }}</UiAppButton>
            <UiAppButton block :disabled="busy || !changed" @click="emit('save', picked)">{{ busy ? t('auth.working') : t('settings.avatar.use') }}</UiAppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.picker-enter-active, .picker-leave-active { transition: opacity 0.2s ease; }
.picker-enter-active .picker-panel, .picker-leave-active .picker-panel { transition: transform 0.32s var(--ease-out-expo), opacity 0.2s ease; }
.picker-enter-from, .picker-leave-to { opacity: 0; }
.picker-enter-from .picker-panel, .picker-leave-to .picker-panel { transform: translateY(12px) scale(0.97); }
@media (prefers-reduced-motion: reduce) { .picker-enter-active .picker-panel, .picker-leave-active .picker-panel, button { transition: opacity 0.2s linear; transform: none !important; } }
</style>
