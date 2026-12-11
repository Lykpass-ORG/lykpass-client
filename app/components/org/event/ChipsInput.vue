<script setup lang="ts">
import { X } from 'lucide-vue-next'
/**
 * A short list of words as chips (tags, a ticket's perks): type one and press Enter or a comma;
 * Backspace in the empty box removes the last. `clean` tidies the whole list after each change.
 */
const items = defineModel<string[]>({ required: true })
const props = withDefaults(defineProps<{ id: string; label: string; max: number; maxLength: number; placeholder?: string; help?: string; /** A longer explanation behind a hint button beside the label. */ tip?: string; small?: boolean; disabled?: boolean; clean?: (list: string[]) => string[] }>(), {
  placeholder: '', help: '', tip: '', clean: (list: string[]) => [...new Set(list.map((x) => x.trim()).filter(Boolean))],
})
const { t } = useI18n()
const draft = ref('')
const full = computed(() => items.value.length >= props.max)
const add = (raw = draft.value) => {
  const next = props.clean([...items.value, ...raw.split(',')].map((x) => x.slice(0, props.maxLength))).slice(0, props.max)
  if (next.join('\n') !== items.value.join('\n')) items.value = next
  draft.value = ''
}
const remove = (item: string) => { items.value = items.value.filter((x) => x !== item) }
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() }
  else if (e.key === 'Backspace' && !draft.value && items.value.length) items.value = items.value.slice(0, -1)
}
const onPaste = (e: ClipboardEvent) => {
  const text = e.clipboardData?.getData('text') ?? ''
  if (text.includes(',')) { e.preventDefault(); add(text) }
}
</script>

<template>
  <div class="min-w-0">
    <UiFieldLabel :for="id" :label="label" :small="small" :hint="tip || undefined" :note="t('orgEvents.form.chipsCount', { n: items.length, max })" />
    <div class="flex min-w-0 flex-wrap items-center gap-1.5 rounded-card border border-line bg-paper px-2.5 field-draw" :class="[small ? 'mt-1 py-1.5' : 'mt-1.5 py-2', props.disabled ? 'opacity-60' : '']">
      <span v-for="item in items" :key="item" class="inline-flex min-w-0 max-w-full items-center gap-1 rounded-tag bg-tint py-1 pl-2.5 pr-1 text-sm max-sm:gap-2 max-sm:py-1.5 max-sm:pr-2">
        <span class="truncate">{{ item }}</span>
        <button type="button" class="relative grid h-5 w-5 shrink-0 place-items-center rounded-full text-mute before:absolute before:-inset-2.5 before:content-[''] hover:bg-tint-2 hover:text-ink active:bg-tint-2 sm:before:-inset-1" :disabled="props.disabled" :aria-label="t('orgEvents.form.removeChip', { item })" @click="remove(item)"><X class="h-3 w-3" aria-hidden /></button>
      </span>
      <input :id="id" v-model="draft" type="text" :maxlength="maxLength" :disabled="props.disabled || full" autocomplete="off" enterkeyhint="done"
        class="field-bare min-w-[6rem] flex-1 bg-transparent px-1.5 py-1.5 placeholder:text-mute/70" :class="small ? 'text-base sm:text-sm' : 'text-base sm:text-[0.95rem]'" :placeholder="full ? '' : placeholder" :aria-describedby="help ? `${id}-h` : undefined"
        @keydown="onKey" @paste="onPaste" @blur="add()">
    </div>
    <p v-if="help" :id="`${id}-h`" class="mt-1 text-xs text-mute">{{ help }}</p>
  </div>
</template>
