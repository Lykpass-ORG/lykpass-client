<script setup lang="ts">
/**
 * A row that scrolls sideways (filter chips) with its own slim indicator instead of the browser's
 * scrollbar: the edges fade where there is more to see, and a short track under the row shows where
 * you are. The thumb can be dragged and the track clicked, for a mouse with no sideways wheel.
 * Nothing extra is drawn while everything fits.
 */
defineOptions({ inheritAttrs: false })
const el = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const overflow = ref(false)
const atStart = ref(true)
const atEnd = ref(true)
const size = ref(100) // thumb width, % of the track
const at = ref(0) // thumb position, 0..1

const measure = () => {
  const s = el.value
  if (!s) return
  const room = s.scrollWidth - s.clientWidth
  overflow.value = room > 1
  atStart.value = s.scrollLeft <= 1
  atEnd.value = s.scrollLeft >= room - 1
  size.value = overflow.value ? Math.max(14, (s.clientWidth / s.scrollWidth) * 100) : 100
  at.value = room > 0 ? Math.min(1, Math.max(0, s.scrollLeft / room)) : 0
}

let ro: ResizeObserver | null = null
onMounted(() => {
  const s = el.value
  if (!s) return
  ro = new ResizeObserver(measure)
  ro.observe(s)
  for (const c of Array.from(s.children)) ro.observe(c)
  measure()
})
onBeforeUnmount(() => ro?.disconnect())

const smooth = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

// Dragging the thumb: the row moves as far as the thumb would, scaled to the row's full width.
let drag: { x: number; left: number; id: number } | null = null
const grab = (e: PointerEvent) => {
  if (!el.value) return
  drag = { x: e.clientX, left: el.value.scrollLeft, id: e.pointerId }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  e.preventDefault()
}
const move = (e: PointerEvent) => {
  if (!drag || drag.id !== e.pointerId || !el.value || !track.value) return
  el.value.scrollLeft = drag.left + (e.clientX - drag.x) * (el.value.scrollWidth / track.value.clientWidth)
}
const drop = () => { drag = null }
// Clicking the track beside the thumb turns the row by most of a screen toward the click.
const jump = (e: PointerEvent) => {
  if (!el.value || !track.value || e.target !== track.value) return
  const r = track.value.getBoundingClientRect()
  const thumbMid = r.left + r.width * ((at.value * (100 - size.value)) + size.value / 2) / 100
  el.value.scrollBy({ left: Math.sign(e.clientX - thumbMid) * el.value.clientWidth * 0.8, behavior: smooth() })
}
</script>

<template>
  <div class="min-w-0">
    <div
      ref="el" v-bind="$attrs" class="scroll-row hide-scrollbar overflow-x-auto overscroll-x-contain"
      :style="{ '--fade-l': overflow && !atStart ? '28px' : '0px', '--fade-r': overflow && !atEnd ? '28px' : '0px' }"
      @scroll.passive="measure"
    >
      <slot />
    </div>
    <div
      v-if="overflow" ref="track" class="group relative mx-auto mt-1.5 h-3 w-full max-w-40 cursor-pointer touch-none"
      aria-hidden="true" @pointerdown="jump"
    >
      <span class="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-tint-2" />
      <span
        class="absolute top-1/2 h-1 -translate-y-1/2 cursor-grab rounded-full bg-mute/60 transition-[height,background-color] duration-150 active:cursor-grabbing group-hover:h-1.5 group-hover:bg-brand"
        :style="{ width: `${size}%`, left: `${at * (100 - size)}%` }"
        @pointerdown.stop="grab" @pointermove="move" @pointerup="drop" @pointercancel="drop"
      />
    </div>
  </div>
</template>

<style scoped>
.scroll-row {
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
  mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
}
</style>
