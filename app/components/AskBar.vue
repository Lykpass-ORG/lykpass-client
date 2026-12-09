<script setup lang="ts">
import { ArrowUp, Search } from 'lucide-vue-next'
const props = withDefaults(defineProps<{ modelValue?: string; size?: 'lg' | 'md'; thinking?: boolean }>(), { modelValue: '', size: 'lg' })
const { t } = useI18n()
const emit = defineEmits<{ 'update:modelValue': [string]; submit: [string] }>()
const text = ref(props.modelValue)
watch(() => props.modelValue, (v) => (text.value = v))
const submit = () => { const v = text.value.trim(); if (v) emit('submit', v) }
</script>

<template>
  <form role="search" class="flex items-center gap-2 rounded-card bg-surface p-1.5 pl-4 shadow-lift ring-1 ring-line focus-within:ring-2 focus-within:ring-ink" :class="size === 'lg' ? 'sm:p-2 sm:pl-5' : ''" @submit.prevent="submit">
    <Search class="h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
    <label for="ask" class="sr-only">{{ t('site.ask.label') }}</label>
    <input id="ask" v-model="text" type="search" autocomplete="off" :placeholder="t('site.ask.placeholder')"
      class="field-bare min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink placeholder:text-mute/80 sm:text-[1.05rem]" @input="emit('update:modelValue', text)" />
    <button type="submit" class="grid h-11 shrink-0 place-items-center rounded-ctl bg-brand px-4 font-medium text-on-brand transition-[background-color,transform] duration-150 ease-expo hover:bg-brand-deep active:scale-[0.98] sm:px-5" :aria-label="t('site.ask.submitLabel')">
      <span class="hidden sm:inline">{{ t('site.ask.submit') }}</span><ArrowUp class="h-5 w-5 sm:hidden" :stroke-width="1.5" aria-hidden />
    </button>
  </form>
</template>
