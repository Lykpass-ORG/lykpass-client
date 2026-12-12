<script setup lang="ts">
import { ArrowUp } from 'lucide-vue-next'
/** Where a chat message is written: grows with the text up to five lines. Enter sends, Shift+Enter starts a new line. */
const text = defineModel<string>({ required: true })
const props = defineProps<{ id: string; label: string; placeholder?: string; busy?: boolean }>()
const emit = defineEmits<{ send: [] }>()
const { t } = useI18n()
const el = ref<HTMLTextAreaElement | null>(null)
const ready = computed(() => !!text.value.trim() && !props.busy)
const grow = () => { const x = el.value; if (!x) return; x.style.height = 'auto'; x.style.height = `${Math.min(x.scrollHeight, 140)}px` }
watch(text, () => nextTick(grow))
onMounted(grow)
const send = () => { if (ready.value) emit('send') }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send() } }
</script>

<template>
  <form class="boris-composer" :data-busy="busy || undefined" @submit.prevent="send">
    <div class="flex items-end gap-2 p-1.5 pl-4">
      <label :for="id" class="sr-only">{{ label }}</label>
      <textarea :id="id" ref="el" v-model="text" rows="1" enterkeyhint="send" maxlength="2000" class="field-bare max-h-[8.75rem] min-h-11 min-w-0 flex-1 resize-none bg-transparent placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap py-2.5 text-base leading-6" :placeholder="placeholder ?? label" @keydown="onKey" />
      <button type="submit" class="grid h-11 w-11 shrink-0 place-items-center rounded-ctl transition-colors" :class="ready ? 'bg-brand text-on-brand hover:bg-brand-deep' : 'bg-tint text-mute'" :disabled="!ready" :aria-label="t('support.send')"><ArrowUp class="h-5 w-5" aria-hidden /></button>
    </div>
  </form>
</template>
