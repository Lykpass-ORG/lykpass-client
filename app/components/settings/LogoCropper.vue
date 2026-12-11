<script setup lang="ts">
import { Maximize, Minimize, RotateCcw, ZoomIn, ZoomOut } from 'lucide-vue-next'
/**
 * Frame a logo in a square before it is uploaded: drag (or arrow keys) to move it, pinch, scroll or the
 * slider to zoom, "Fit" to show the whole of a wide wordmark. The previews show it at the sizes people
 * will see. "Use this logo" crops to 512×512, uploads with a progress bar and saves, so the dialog is its
 * own confirmation step. Escape, Cancel or the backdrop close it, except while uploading.
 * The same frame serves other square pictures (a person in an event's line-up): `title`, `sub`,
 * `useLabel`, `fitLabel`, `frameLabel` and `previewHint` replace the logo's wording, and `round` shows
 * the previews as circles.
 */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ image: HTMLImageElement | null; name?: string | null; busy?: boolean; progress?: number; error?: string; title?: string; sub?: string; useLabel?: string; fitLabel?: string; frameLabel?: string; previewHint?: string; round?: boolean }>()
const emit = defineEmits<{ use: [crop: { cx: number; cy: number; half: number }] }>()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
const close = () => { if (!props.busy) open.value = false }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
watch(open, (v) => { if (v) document.addEventListener('keydown', onKey); else document.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

/* ---- the frame ---- */
const MAX_ZOOM = 5
const frame = ref<HTMLElement | null>(null)
const side = ref(288) // the frame's width in CSS pixels, measured
let ro: ResizeObserver | null = null
watch(frame, (el) => {
  ro?.disconnect()
  if (!el) return
  ro = new ResizeObserver(([e]) => { if (e) side.value = e.contentRect.width })
  ro.observe(el)
})
onBeforeUnmount(() => ro?.disconnect())

const size = computed(() => (props.image ? imageSize(props.image) : { w: 1, h: 1 }))
const short = computed(() => Math.min(size.value.w, size.value.h))
const long = computed(() => Math.max(size.value.w, size.value.h))
/** Zoom 1 fills the square (the short side fits). Below 1, down to minZoom, the whole image fits. */
const minZoom = computed(() => short.value / long.value)
const zoom = ref(1)
const cx = ref(0)
const cy = ref(0)
/** Half the crop's side, in image pixels. */
const half = computed(() => short.value / (2 * zoom.value))
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const settle = () => {
  const { w, h } = size.value
  cx.value = half.value >= w / 2 ? w / 2 : clamp(cx.value, half.value, w - half.value)
  cy.value = half.value >= h / 2 ? h / 2 : clamp(cy.value, half.value, h - half.value)
}
const reset = () => { zoom.value = 1; cx.value = size.value.w / 2; cy.value = size.value.h / 2 }
const fit = () => { zoom.value = minZoom.value; settle() }
watch(() => props.image, () => reset(), { immediate: true })
const setZoom = (z: number) => { zoom.value = clamp(z, minZoom.value, MAX_ZOOM); settle() }
const fitted = computed(() => Math.abs(zoom.value - minZoom.value) < 0.001)
const square = computed(() => minZoom.value > 0.999) // a square image: Fit and Fill are the same

/** Screen pixels per image pixel. */
const scale = computed(() => side.value / (2 * half.value))
const imgStyle = computed(() => ({
  width: `${size.value.w}px`,
  height: `${size.value.h}px`,
  transform: `translate(${side.value / 2 - cx.value * scale.value}px, ${side.value / 2 - cy.value * scale.value}px) scale(${scale.value})`,
}))

/* ---- drag, pinch, wheel, keys ---- */
const pointers = new Map<number, { x: number; y: number }>()
let pinch = 0
const dragging = ref(false)
const down = (e: PointerEvent) => {
  if (props.busy) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  dragging.value = true
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y) }
}
const move = (e: PointerEvent) => {
  const was = pointers.get(e.pointerId)
  if (!was) return
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]
    const d = Math.hypot(a!.x - b!.x, a!.y - b!.y)
    if (pinch) setZoom(zoom.value * (d / pinch))
    pinch = d
    return
  }
  cx.value -= (e.clientX - was.x) / scale.value
  cy.value -= (e.clientY - was.y) / scale.value
  settle()
}
const up = (e: PointerEvent) => { pointers.delete(e.pointerId); pinch = 0; dragging.value = pointers.size > 0 }
const wheel = (e: WheelEvent) => { if (!props.busy) setZoom(zoom.value * Math.exp(-e.deltaY * 0.0015)) }
const keys = (e: KeyboardEvent) => {
  if (props.busy) return
  const step = (e.shiftKey ? 40 : 10) / scale.value
  const moves: Record<string, () => void> = {
    ArrowLeft: () => { cx.value += step }, ArrowRight: () => { cx.value -= step },
    ArrowUp: () => { cy.value += step }, ArrowDown: () => { cy.value -= step },
    '+': () => setZoom(zoom.value * 1.15), '=': () => setZoom(zoom.value * 1.15), '-': () => setZoom(zoom.value / 1.15),
  }
  const run = moves[e.key]
  if (!run) return
  e.preventDefault(); run(); settle()
}
// The slider is logarithmic, so each notch feels like the same step whether zoomed in or out.
const sliderMin = computed(() => Math.log(minZoom.value))
const slider = computed({ get: () => Math.log(zoom.value), set: (v: number) => setZoom(Math.exp(v)) })

/* ---- previews: the same crop, drawn small ---- */
const preview = (px: number) => {
  const k = px / (2 * half.value)
  return { width: `${size.value.w * k}px`, height: `${size.value.h * k}px`, transform: `translate(${(half.value - cx.value) * k}px, ${(half.value - cy.value) * k}px)` }
}
const use = () => emit('use', { cx: cx.value, cy: cy.value, half: half.value })
const pct = computed(() => Math.round((props.progress ?? 0) * 100))
</script>

<template>
  <Teleport to="body">
    <Transition name="picker">
      <div v-if="open && image" class="fixed inset-0 z-[130] grid place-items-end p-3 sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="lc-t" aria-describedby="lc-s">
        <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="close" />
        <div ref="panel" tabindex="-1" class="picker-panel relative flex max-h-full w-full min-w-0 flex-col overflow-y-auto overscroll-contain rounded-panel bg-surface text-ink shadow-lift sm:max-w-[26rem]">
          <div class="p-5 pb-3 sm:p-6 sm:pb-3">
            <h2 id="lc-t" class="font-display text-[1.375rem] font-semibold leading-tight sm:text-2xl">{{ title ?? t('settings.org.logo.cropTitle') }}</h2>
            <p id="lc-s" class="mt-1 text-sm text-mute">{{ sub ?? t('settings.org.logo.cropSub') }}</p>
          </div>

          <div class="px-5 sm:px-6">
            <!-- The frame: what is inside the square is the logo. A checkerboard shows transparent areas. -->
            <div ref="frame" class="lc-checker relative mx-auto aspect-square w-full max-w-[18rem] touch-none select-none overflow-hidden rounded-[1.25rem] outline-none ring-1 ring-line focus-visible:ring-2 focus-visible:ring-brand"
              :class="busy ? 'cursor-default' : dragging ? 'cursor-grabbing' : 'cursor-grab'"
              tabindex="0" role="application" :aria-label="frameLabel ?? t('settings.org.logo.frameLabel')" :aria-roledescription="t('settings.org.logo.frameRole')"
              @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @wheel.prevent="wheel" @keydown="keys">
              <img :src="image.src" alt="" class="pointer-events-none absolute left-0 top-0 max-w-none origin-top-left" :style="imgStyle" draggable="false">
              <!-- Thirds while moving, to line things up. -->
              <div class="lc-grid pointer-events-none absolute inset-0 transition-opacity duration-200" :class="dragging ? 'opacity-100' : 'opacity-0'" aria-hidden="true" />
              <!-- Uploading: the frame dims and fills from the bottom. -->
              <div v-if="busy" class="absolute inset-0 grid place-items-center bg-night/40 text-white" aria-hidden="true">
                <div class="absolute inset-x-0 bottom-0 bg-brand/35 transition-[height] duration-200 ease-out" :style="{ height: `${pct}%` }" />
                <span class="relative font-display text-3xl font-semibold tabular-nums">{{ pct }}%</span>
              </div>
            </div>

            <!-- Zoom -->
            <div class="mx-auto mt-4 flex max-w-[18rem] items-center gap-2.5">
              <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint disabled:opacity-40 sm:h-9 sm:w-9" :aria-label="t('settings.org.logo.zoomOut')" :disabled="busy || zoom <= minZoom + 0.001" @click="setZoom(zoom / 1.25)"><ZoomOut class="h-[1.1rem] w-[1.1rem]" aria-hidden /></button>
              <input v-model.number="slider" type="range" class="lc-range min-w-0 flex-1" :min="sliderMin" :max="Math.log(MAX_ZOOM)" step="0.01" :disabled="busy" :aria-label="t('settings.org.logo.zoom')" :aria-valuetext="`${Math.round(zoom * 100)}%`">
              <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint disabled:opacity-40 sm:h-9 sm:w-9" :aria-label="t('settings.org.logo.zoomIn')" :disabled="busy || zoom >= MAX_ZOOM - 0.001" @click="setZoom(zoom * 1.25)"><ZoomIn class="h-[1.1rem] w-[1.1rem]" aria-hidden /></button>
            </div>
            <div class="mx-auto mt-2 flex max-w-[18rem] flex-wrap items-center justify-center gap-2">
              <button v-if="!square" type="button" class="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-tint px-3.5 text-sm font-semibold hover:bg-tint-2 active:bg-tint-2 disabled:opacity-40 sm:min-h-9" :disabled="busy" :aria-pressed="fitted" @click="fitted ? reset() : fit()">
                <component :is="fitted ? Maximize : Minimize" class="h-4 w-4" aria-hidden />{{ fitted ? t('settings.org.logo.fill') : (fitLabel ?? t('settings.org.logo.fit')) }}
              </button>
              <button type="button" class="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-mute hover:bg-tint hover:text-ink active:bg-tint disabled:opacity-40 sm:min-h-9" :disabled="busy" @click="reset"><RotateCcw class="h-4 w-4" aria-hidden />{{ t('settings.org.logo.reset') }}</button>
            </div>

            <!-- How it will look: in the menu and next to an event. -->
            <div class="mt-5 flex items-center gap-4 rounded-card bg-grp p-3.5">
              <div class="flex shrink-0 items-end gap-2.5" aria-hidden="true">
                <span v-for="px in [56, 40, 28]" :key="px" class="lc-checker relative shrink-0 overflow-hidden ring-1 ring-line" :class="round ? 'rounded-full' : px > 30 ? 'rounded-xl' : 'rounded-lg'" :style="{ width: `${px}px`, height: `${px}px` }">
                  <img :src="image.src" alt="" class="absolute left-0 top-0 max-w-none origin-top-left" :style="preview(px)" draggable="false">
                </span>
              </div>
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold">{{ name }}</p>
                <p class="text-xs text-mute">{{ previewHint ?? t('settings.org.logo.previewHint') }}</p>
              </div>
            </div>

            <p v-if="error" class="mt-4 rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ error }}</p>
            <p class="sr-only" role="status" aria-live="polite">{{ busy ? t('settings.org.logo.uploading', { pct }) : '' }}</p>
          </div>

          <div class="flex flex-col-reverse gap-2.5 p-5 pt-5 sm:flex-row sm:p-6 sm:pt-5">
            <UiAppButton variant="soft" block :disabled="busy" @click="close">{{ t('common.cancel') }}</UiAppButton>
            <UiAppButton block :disabled="busy" @click="use">{{ busy ? t('settings.org.logo.uploading', { pct }) : (useLabel ?? t('settings.org.logo.use')) }}</UiAppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lc-checker {
  background-color: #fff;
  background-image: linear-gradient(45deg, #eceef1 25%, transparent 25%), linear-gradient(-45deg, #eceef1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #eceef1 75%), linear-gradient(-45deg, transparent 75%, #eceef1 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}
.lc-grid {
  background-image: linear-gradient(to right, rgb(255 255 255 / 0.55) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 0.55) 1px, transparent 1px);
  background-size: calc(100% / 3) calc(100% / 3);
  background-position: -1px -1px;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
}
.lc-range { accent-color: var(--color-brand); height: 2.25rem; }
.picker-enter-active, .picker-leave-active { transition: opacity 0.2s ease; }
.picker-enter-active .picker-panel, .picker-leave-active .picker-panel { transition: transform 0.32s var(--ease-out-expo), opacity 0.2s ease; }
.picker-enter-from, .picker-leave-to { opacity: 0; }
.picker-enter-from .picker-panel, .picker-leave-to .picker-panel { transform: translateY(12px) scale(0.97); }
@media (prefers-reduced-motion: reduce) { .picker-enter-active .picker-panel, .picker-leave-active .picker-panel { transition: opacity 0.2s linear; transform: none !important; } }
</style>
