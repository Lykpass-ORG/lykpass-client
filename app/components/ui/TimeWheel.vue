<script setup lang="ts">
/** One iOS-style wheel: scroll-snapped rows with a centred selection. */
const props = defineProps<{ items: string[]; label: string }>()
const idx = defineModel<number>({ required: true })
const ROW = 40
// Ids come from useId(): the label is translated and may contain spaces, which would break aria-activedescendant.
const uid = useId()
const el = ref<HTMLElement | null>(null)
let t: ReturnType<typeof setTimeout> | undefined
let programmatic = false
const to = (i: number, smooth = false) => { programmatic = true; el.value?.scrollTo({ top: i * ROW, behavior: smooth ? 'smooth' : 'auto' }); setTimeout(() => (programmatic = false), smooth ? 350 : 50) }
onMounted(() => to(idx.value))
watch(idx, (i) => { if (el.value && Math.round(el.value.scrollTop / ROW) !== i) to(i, true) })
const onScroll = () => {
  if (programmatic) return
  clearTimeout(t)
  t = setTimeout(() => { const i = Math.max(0, Math.min(props.items.length - 1, Math.round((el.value?.scrollTop ?? 0) / ROW))); if (i !== idx.value) idx.value = i }, 90)
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); idx.value = Math.min(props.items.length - 1, idx.value + 1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); idx.value = Math.max(0, idx.value - 1) }
}
onBeforeUnmount(() => clearTimeout(t))
</script>

<template>
  <div ref="el" class="hide-scrollbar wheel-mask relative h-[200px] flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain text-center focus-visible:outline-none" role="listbox" :aria-label="label" tabindex="0" :aria-activedescendant="`${uid}-${idx}`" @scroll.passive="onScroll" @keydown="onKey">
    <div :style="{ height: `${ROW * 2}px` }" aria-hidden="true" />
    <div v-for="(it, i) in items" :id="`${uid}-${i}`" :key="it" role="option" :aria-selected="i === idx" class="grid cursor-pointer snap-center place-items-center font-display text-xl tabular transition-[color,opacity] duration-150" :class="i === idx ? 'font-semibold text-ink' : 'text-mute/70'" :style="{ height: `${ROW}px` }" @click="idx = i">{{ it }}</div>
    <div :style="{ height: `${ROW * 2}px` }" aria-hidden="true" />
  </div>
</template>
