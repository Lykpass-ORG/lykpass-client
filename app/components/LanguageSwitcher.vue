<script setup lang="ts">
import { Check } from 'lucide-vue-next'
const props = defineProps<{ onInk?: boolean; compact?: boolean; inline?: boolean; bare?: boolean }>()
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
  <ul v-if="props.inline" class="grid auto-cols-fr grid-flow-col gap-2" :aria-label="t('lang.label')">
    <li v-for="l in locales" :key="l.code">
      <NuxtLink :to="switchLocalePath(l.code)" :lang="l.language" :hreflang="l.language" :aria-label="l.name" :aria-current="l.code === locale ? 'true' : undefined"
        class="flex h-11 items-center justify-center gap-1.5 rounded-ctl text-[0.85rem] font-medium uppercase transition-colors duration-150"
        :class="l.code === locale ? (props.onInk ? 'bg-white text-night' : 'bg-pick text-on-pick') : (props.onInk ? 'text-white ring-1 ring-inset ring-white/20 hover:bg-white/10' : 'text-ink ring-1 ring-inset ring-line hover:bg-tint')">
        <UiFlag :language="l.language" />{{ l.code }}
      </NuxtLink>
    </li>
  </ul>
  <div v-else class="relative">
    <button ref="trigger" type="button" :aria-label="`${t('lang.switchTo')} (${current?.name})`" aria-haspopup="true" :aria-expanded="open"
      class="flex h-11 shrink-0 items-center gap-2 rounded-ctl px-3 text-[0.85rem] font-medium uppercase transition-colors duration-150"
      :class="[props.bare ? 'w-11 justify-center !px-0' : props.onInk ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-tint text-ink hover:bg-tint-2', props.compact ? '!h-9 px-2.5' : '']" @click="toggle">
      <UiFlag :language="current?.language" :plain="props.bare" :class="props.bare ? '!h-[18px] !w-6' : ''" /><span v-if="!props.bare">{{ locale }}</span>
    </button>
    <Teleport to="body">
      <div v-if="open && sheet" class="fixed inset-0 z-[130] bg-night/40" @click="close()" />
      <div v-if="open" ref="panel" :style="style" class="z-[140] overflow-auto rounded-card bg-surface p-1.5 text-ink shadow-lift ring-1 ring-sep"
        :class="sheet ? 'fixed inset-x-3 bottom-3' : ''" @keydown="move">
        <p class="px-3 pb-1 pt-2 text-xs font-medium text-mute">{{ t('lang.label') }}</p>
        <ul ref="list">
          <li v-for="l in locales" :key="l.code">
            <NuxtLink :to="switchLocalePath(l.code)" :lang="l.language" :hreflang="l.language" :aria-current="l.code === locale ? 'true' : undefined"
              class="flex items-center gap-3 rounded-ctl px-3 py-2.5 text-[0.95rem] font-medium outline-none hover:bg-tint focus-visible:bg-tint" @click="close()">
              <UiFlag :language="l.language" /><span class="flex-1">{{ l.name }}</span><Check v-if="l.code === locale" class="h-4 w-4 text-ink" :stroke-width="1.5" aria-hidden />
            </NuxtLink>
          </li>
        </ul>
      </div>
    </Teleport>
  </div>
</template>
