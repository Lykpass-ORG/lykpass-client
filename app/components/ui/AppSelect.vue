<script setup lang="ts" generic="T extends string | number">
import { Check, ChevronsUpDown } from 'lucide-vue-next'
export interface SelectOption<V> { value: V; label: string; hint?: string }
const model = defineModel<T>({ required: true })
const props = withDefaults(defineProps<{ options: SelectOption<T>[]; label?: string; placeholder?: string; id?: string; block?: boolean; size?: 'md' | 'sm'; icon?: Component }>(), { block: true, size: 'md', placeholder: undefined })
const { t } = useI18n()
const uid = useId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ matchTrigger: true, minWidth: 200, estHeight: Math.min(props.options.length * 46 + 16, 340) })
const current = computed(() => props.options.find((o) => o.value === model.value))
const active = ref(0)
watch(open, (v) => { if (v) { active.value = Math.max(0, props.options.findIndex((o) => o.value === model.value)); nextTick(() => panel.value?.querySelector<HTMLElement>('[data-active=true]')?.scrollIntoView({ block: 'nearest' })) } })
const choose = (o: SelectOption<T>) => { model.value = o.value; close(true) }
const onKey = (e: KeyboardEvent) => {
  if (!open.value) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); toggle() } return }
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(props.options.length - 1, active.value + 1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1) }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(props.options[active.value]!) }
  else if (e.key === 'Tab') close()
  nextTick(() => panel.value?.querySelector<HTMLElement>('[data-active=true]')?.scrollIntoView({ block: 'nearest' }))
}
</script>

<template>
  <div :class="block ? 'block' : 'inline-block'">
    <button :id="id" ref="trigger" type="button" role="combobox" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="`${uid}-list`" :aria-label="label"
      class="group flex w-full items-center justify-between gap-3 rounded-card border border-line bg-surface text-left field-draw hover:border-mute/40 focus-visible:outline-none"
      :class="[size === 'sm' ? 'px-3.5 py-2 text-sm max-sm:min-h-11 pointer-coarse:min-h-11' : 'px-4 py-3', open ? 'is-drawn bg-tint' : '']"
      @click="toggle" @keydown="onKey">
      <span class="flex min-w-0 items-center gap-2.5"><component :is="icon" v-if="icon" class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="truncate" :class="current ? '' : 'text-mute'">{{ current?.label ?? placeholder ?? t('ui.select.placeholder') }}</span></span>
      <ChevronsUpDown class="h-4 w-4 shrink-0 text-mute transition-colors group-hover:text-ink" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <!-- z-[125]: above any dialog it sits in (dialogs are z-[120]), below confirm/idle prompts. -->
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div :id="`${uid}-list`" ref="panel" role="listbox" :aria-label="label" tabindex="-1"
            class="pop-panel pointer-events-auto overflow-y-auto border border-line bg-surface/95 p-1.5 shadow-lift backdrop-blur-2xl"
            :class="sheet ? 'absolute inset-x-0 bottom-0 max-h-[70dvh] overscroll-contain rounded-t-panel pb-[max(1.5rem,env(safe-area-inset-bottom))]' : 'rounded-card'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="mx-auto mb-2 mt-1 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            <p v-if="sheet && label" class="px-3 pb-2 pt-1 text-sm font-semibold text-mute">{{ label }}</p>
            <button v-for="(o, i) in options" :id="`${uid}-o${i}`" :key="String(o.value)" type="button" role="option" :aria-selected="o.value === model" :data-active="i === active"
              class="flex min-h-11 w-full items-center justify-between gap-3 rounded-card px-3 py-2.5 text-left text-[0.95rem] transition-colors active:bg-tint sm:min-h-0" :class="[i === active ? 'bg-tint' : '', o.value === model ? 'font-semibold' : '']"
              @mouseenter="active = i" @click="choose(o)">
              <span class="min-w-0"><span class="block truncate">{{ o.label }}</span><span v-if="o.hint" class="block truncate text-xs font-normal text-mute">{{ o.hint }}</span></span>
              <Check v-if="o.value === model" class="h-4 w-4 shrink-0 text-brand-ink" aria-hidden />
            </button>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
