<script setup lang="ts">
import { Moon, Sun } from 'lucide-vue-next'
defineProps<{ onInk?: boolean }>()
const { t } = useI18n()
const mode = useColorMode()
const dark = computed(() => mode.value === 'dark')
const toggle = () => {
  const root = document.documentElement
  root.classList.add('theme-fade')
  mode.preference = dark.value ? 'light' : 'dark'
  setTimeout(() => root.classList.remove('theme-fade'), 500)
}
</script>

<template>
  <button type="button" :aria-label="dark ? t('common.toLight') : t('common.toDark')" class="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full transition-colors duration-300"
    :class="onInk ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-tint text-ink hover:bg-tint-2'" @click="toggle">
    <ClientOnly>
      <Sun aria-hidden class="keep-transition absolute h-[1.15rem] w-[1.15rem] transition-[transform,opacity] duration-500 ease-expo" :class="dark ? 'rotate-90 scale-50 opacity-0' : 'opacity-100'" />
      <Moon aria-hidden class="keep-transition absolute h-[1.1rem] w-[1.1rem] transition-[transform,opacity] duration-500 ease-expo" :class="dark ? 'opacity-100' : '-rotate-90 scale-50 opacity-0'" />
      <template #fallback><Sun aria-hidden class="h-[1.15rem] w-[1.15rem]" /></template>
    </ClientOnly>
  </button>
</template>
