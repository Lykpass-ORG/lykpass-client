<script setup lang="ts">
import { MoreHorizontal } from 'lucide-vue-next'
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
/** One thing the menu offers. With `why`, it is shown but can't be chosen, and says why. */
export interface RowMenuItem { key: string; label: string; icon: Component; to?: RouteLocationRaw; run?: () => void; why?: string; tone?: 'bad' }
/** The "more" menu of a row: a popover on desktop, a bottom sheet on phones; arrow keys, Home, End and Escape work. */
const props = defineProps<{ items: RowMenuItem[]; label: string; disabled?: boolean }>()
const uid = useId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 248, estHeight: 340 })
const options = () => [...(panel.value?.querySelectorAll<HTMLElement>('[role=menuitem]:not([aria-disabled=true])') ?? [])]
watch(open, (v) => { if (v) nextTick(() => options()[0]?.focus({ preventScroll: true })) })
const onKey = (e: KeyboardEvent) => {
  const els = options()
  const i = els.indexOf(document.activeElement as HTMLElement)
  if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus() }
  else if (e.key === 'Home') { e.preventDefault(); els[0]?.focus() }
  else if (e.key === 'End') { e.preventDefault(); els.at(-1)?.focus() }
  else if (e.key === 'Tab') close()
}
const choose = (item: RowMenuItem) => { if (item.why) return; close(!item.to); item.run?.() }
const itemCls = (item: RowMenuItem) => ['flex w-full min-w-0 items-start gap-3 rounded-ctl px-3 py-2.5 text-left text-[0.95rem] focus:outline-none max-sm:py-3', item.why ? 'cursor-not-allowed text-mute' : `hover:bg-tint focus-visible:bg-tint active:bg-tint ${item.tone === 'bad' ? 'text-bad' : ''}`]
</script>

<template>
  <div class="shrink-0">
    <button ref="trigger" type="button" class="grid h-10 w-10 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint disabled:opacity-40" aria-haspopup="menu" :aria-expanded="open" :aria-controls="`${uid}-m`" :aria-label="props.label" :disabled="disabled" @click="toggle"><MoreHorizontal class="h-5 w-5" aria-hidden /></button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[110] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div :id="`${uid}-m`" ref="panel" role="menu" :aria-label="props.label" class="pop-panel pointer-events-auto overflow-y-auto border border-line bg-surface/95 p-1.5 shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 max-h-[80dvh] overscroll-contain rounded-t-panel pb-[max(1rem,env(safe-area-inset-bottom))]' : 'rounded-card'" :style="sheet ? undefined : style" @keydown="onKey">
            <div v-if="sheet" class="mx-auto mb-2 mt-1 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            <template v-for="item in items" :key="item.key">
              <NuxtLink v-if="item.to && !item.why" :to="item.to" role="menuitem" :class="itemCls(item)" @click="choose(item)"><component :is="item.icon" class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /><span class="min-w-0">{{ item.label }}</span></NuxtLink>
              <button v-else type="button" role="menuitem" :aria-disabled="item.why ? 'true' : undefined" :tabindex="item.why ? -1 : 0" :class="itemCls(item)" @click="choose(item)">
                <component :is="item.icon" class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden />
                <span class="min-w-0"><span class="block">{{ item.label }}</span><span v-if="item.why" class="block text-xs">{{ item.why }}</span></span>
              </button>
            </template>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
