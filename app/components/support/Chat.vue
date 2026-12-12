<script setup lang="ts">
import { Headset, MessageCircle, X } from 'lucide-vue-next'
/*
 * The chat on the help page, with Boris or with the support team. On a phone it takes the whole screen, like any
 * chat there: who you talk to at the top, the conversation in between, the message always above the keyboard.
 * On wider screens it is a panel in the page. `channel` null: closed.
 */
const channel = defineModel<'boris' | 'agent' | null>({ required: true })
const props = defineProps<{ summary: string; boris: boolean }>()
const emit = defineEmits<{ handoff: [summary: string] }>()
const { t } = useI18n()

const phone = ref(false)
let mq: MediaQueryList | undefined
const size = () => { phone.value = !!mq?.matches }
onMounted(() => { mq = matchMedia('(max-width: 639px)'); size(); mq.addEventListener('change', size) })

const shown = computed<'boris' | 'agent' | null>(() => (channel.value === 'boris' && !props.boris ? 'agent' : channel.value))
const tab = computed({ get: () => shown.value ?? 'boris', set: (v) => { channel.value = v } })
const items = computed(() => [...(props.boris ? [{ id: 'boris' as const, label: t('support.tabBoris'), icon: MessageCircle }] : []), { id: 'agent' as const, label: t('support.tabAgent'), icon: Headset }])
const close = () => { channel.value = null }

const full = computed(() => phone.value && !!shown.value)
const { style, keyboard } = useVisibleArea(full)
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, full)
// The page behind stays where it was.
watch(full, (v) => { if (import.meta.client) document.documentElement.style.overflow = v ? 'hidden' : '' })
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && full.value && !e.defaultPrevented && !document.querySelector('[role=listbox]')) close() }
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => { mq?.removeEventListener('change', size); document.removeEventListener('keydown', onKey); if (full.value) document.documentElement.style.overflow = '' })
</script>

<template>
  <div>
    <Teleport to="body">
      <Transition name="chat">
        <div v-if="full" ref="panel" class="fixed inset-x-0 z-[80]" :style="style" role="dialog" aria-modal="true" :aria-label="t('support.title')" tabindex="-1">
          <div class="sheet-panel flex h-full flex-col bg-paper text-ink">
            <header class="flex shrink-0 items-center gap-2 border-b border-line pb-2.5 pl-4 pr-2 pt-[max(0.625rem,env(safe-area-inset-top))]">
              <UiTabs v-model="tab" class="flex-1" block :items="items" :label="t('support.channel')" name="supm" kind="choice" />
              <button type="button" data-autofocus class="grid h-11 w-11 shrink-0 place-items-center rounded-ctl text-mute hover:bg-tint hover:text-ink active:bg-tint" :aria-label="t('common.close')" @click="close"><X class="h-5 w-5" aria-hidden /></button>
            </header>
            <SupportBorisChat v-if="shown === 'boris'" full :keyboard="keyboard" @handoff="emit('handoff', $event)" />
            <SupportAgentChat v-else full :keyboard="keyboard" :summary="summary" />
          </div>
        </div>
      </Transition>
    </Teleport>

    <Transition name="fwd">
      <div v-if="shown && !phone" class="mt-6 rounded-panel bg-tint p-6">
        <UiTabs v-model="tab" class="mb-5" :items="items" :label="t('support.channel')" name="sup" kind="choice" />
        <SupportBorisChat v-if="shown === 'boris'" @handoff="emit('handoff', $event)" />
        <SupportAgentChat v-else :summary="summary" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
/* It covers the whole screen, so it comes up solid: faded, the page would read through it. */
.chat-enter-active, .chat-leave-active { transition: transform 0.36s var(--ease-out-expo); }
.chat-enter-from, .chat-leave-to { transform: translateY(100%); }
@media (prefers-reduced-motion: reduce) { .chat-enter-active, .chat-leave-active { transition: opacity 0.15s ease; } .chat-enter-from, .chat-leave-to { transform: none; opacity: 0; } }
</style>
