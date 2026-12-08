<script setup lang="ts">
import { Check, Languages } from 'lucide-vue-next'
const props = defineProps<{ onInk?: boolean; compact?: boolean }>()
const { locale, locales, t } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 200, estHeight: 220 })
const current = computed(() => locales.value.find((l) => l.code === locale.value))
const list = ref<HTMLElement | null>(null)
watch(open, (v) => { if (v) nextTick(() => list.value?.querySelector<HTMLElement>('[aria-current="true"]')?.focus()) })
const move = (e: KeyboardEvent) => {
  const items = [...(list.value?.querySelectorAll<HTMLElement>('a') ?? [])]
  const i = items.indexOf(document.activeElement as HTMLElement)
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus() }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus() }
}
</script>

<template>
  <div class="relative">
    <button ref="trigger" type="button" :aria-label="`${t('lang.switchTo')} (${current?.name})`" aria-haspopup="true" :aria-expanded="open"
      class="flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.85rem] font-semibold uppercase transition-colors duration-300"
      :class="[props.onInk ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-tint text-ink hover:bg-tint-2', props.compact ? '!h-9 px-2.5' : '']" @click="toggle">
      <Languages class="h-4 w-4" aria-hidden />{{ locale }}
    </button>
    <Teleport to="body">
      <div v-if="open && sheet" class="fixed inset-0 z-[130] bg-night/40" @click="close()" />
      <div v-if="open" ref="panel" :style="style" class="z-[140] overflow-auto rounded-2xl bg-surface p-1.5 text-ink shadow-lift ring-1 ring-sep"
        :class="sheet ? 'fixed inset-x-3 bottom-3' : ''" @keydown="move">
        <p class="px-3 pb-1 pt-2 text-xs font-semibold text-mute">{{ t('lang.label') }}</p>
        <ul ref="list">
          <li v-for="l in locales" :key="l.code">
            <NuxtLink :to="switchLocalePath(l.code)" :lang="l.language" :hreflang="l.language" :aria-current="l.code === locale ? 'true' : undefined"
              class="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-[0.95rem] font-medium outline-none hover:bg-tint focus-visible:bg-tint" @click="close()">
              {{ l.name }}<Check v-if="l.code === locale" class="h-4 w-4 text-brand-ink" aria-hidden />
            </NuxtLink>
          </li>
        </ul>
      </div>
    </Teleport>
  </div>
</template>
