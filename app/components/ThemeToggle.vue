<script setup lang="ts">
import { Moon, Sun } from 'lucide-vue-next'
defineProps<{ onInk?: boolean }>()
const { t } = useI18n()
const mode = useColorMode()
const dark = computed(() => mode.value === 'dark')
// Swap the theme in one frame: every colour changes at once, with transitions off (except the icon)
// so nothing fades on its own schedule, and the attribute is set now instead of on Vue's next tick.
const toggle = () => {
  const next = dark.value ? 'light' : 'dark'
  const root = document.documentElement
  const freeze = document.createElement('style')
  freeze.textContent = '*:not(.keep-transition),*::before,*::after{transition:none!important}'
  document.head.appendChild(freeze)
  root.classList.remove(mode.value)
  root.classList.add(next)
  root.setAttribute('data-theme', next)
  mode.preference = next
  void getComputedStyle(root).color
  requestAnimationFrame(() => requestAnimationFrame(() => freeze.remove()))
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
