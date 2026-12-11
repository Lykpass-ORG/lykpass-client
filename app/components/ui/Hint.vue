<script setup lang="ts">
import { Info } from 'lucide-vue-next'
/**
 * A small "what is this for?" button beside a label. With a mouse it opens on hover and stays while the
 * pointer is over the note; with a keyboard it opens on focus and closes on Escape or when focus leaves;
 * on a touch screen a tap opens it and a tap anywhere else closes it. The note is placed against the
 * viewport (above or below the button, never past an edge), so it works inside any scrolling area.
 * Screen readers get the text as the button's description whether or not the note is showing.
 * Put it next to a <label>, never inside one.
 */
const props = defineProps<{ text: string; /** What it explains ("Format"), for the button's name. */ label?: string; /** It sits on a dark panel. */ dark?: boolean }>()
const { t } = useI18n()
const id = useId()
const btn = ref<HTMLButtonElement | null>(null)
const tip = ref<HTMLElement | null>(null)
const open = ref(false)
/** Opened by a tap or a click: it stays until dismissed, whatever the pointer does. */
const pinned = ref(false)
const style = ref<Record<string, string>>({})
let timer: ReturnType<typeof setTimeout> | undefined

const EDGE = 12
const place = () => {
  const b = btn.value
  if (!b) return
  const r = b.getBoundingClientRect()
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  if (r.bottom < 0 || r.top > vh) { hide(); return } // scrolled away: a note about nothing
  const width = Math.min(320, vw - EDGE * 2)
  const mid = r.left + r.width / 2
  const left = Math.min(Math.max(EDGE, mid - width / 2), vw - width - EDGE)
  const height = tip.value?.offsetHeight ?? 88
  const below = vh - r.bottom - EDGE
  const above = r.top - EDGE
  const up = below < height + 8 && above > below
  style.value = { left: `${left}px`, width: `${width}px`, maxHeight: `${Math.max(64, up ? above - 8 : below - 8)}px`, ...(up ? { bottom: `${vh - r.top + 8}px` } : { top: `${r.bottom + 8}px` }) }
}
const show = () => {
  clearTimeout(timer)
  if (open.value) return
  place()
  open.value = true
  nextTick(place) // again now that its real height is known
}
function hide() {
  clearTimeout(timer)
  open.value = false
  pinned.value = false
}
const later = (fn: () => void) => { clearTimeout(timer); timer = setTimeout(fn, 120) }
const keep = () => clearTimeout(timer)

const onEnter = (e: PointerEvent) => { if (e.pointerType === 'mouse') later(show) }
const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !pinned.value) later(hide) }
const onFocus = () => { if (btn.value?.matches(':focus-visible')) show() }
const onBlur = () => { if (!pinned.value || !tip.value?.matches(':hover')) hide() }
const onClick = () => {
  if (open.value && pinned.value) { hide(); return }
  pinned.value = true
  show()
}

const onDocDown = (e: Event) => {
  const el = e.target as Node
  if (btn.value?.contains(el) || tip.value?.contains(el)) return
  hide()
}
const onDocKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); hide() } }
const onMove = () => place()
// Listening only while a note is open: a form holds dozens of these.
watch(open, (v) => {
  if (!import.meta.client) return
  const on = v ? 'addEventListener' : 'removeEventListener'
  document[on]('pointerdown', onDocDown, true)
  document[on]('keydown', onDocKey as EventListener, true)
  window[on]('resize', onMove)
  window[on]('scroll', onMove, true)
})
onBeforeUnmount(() => { if (open.value) hide(); clearTimeout(timer) })
</script>

<template>
  <span class="inline-flex shrink-0 align-middle">
    <button ref="btn" type="button" :aria-label="label ? t('ui.hint.about', { label }) : t('ui.hint.more')" :aria-describedby="`${id}-d`"
      class="relative grid h-5 w-5 place-items-center rounded-full transition-colors duration-150 before:absolute before:-inset-2 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand pointer-coarse:before:-inset-3"
      :class="dark ? (open ? 'text-white' : 'text-white/70 hover:text-white focus-visible:text-white') : (open ? 'text-ink' : 'text-mute hover:text-ink focus-visible:text-ink')"
      @pointerenter="onEnter" @pointerleave="onLeave" @focus="onFocus" @blur="onBlur" @click="onClick">
      <Info class="h-4 w-4" :stroke-width="1.75" aria-hidden />
    </button>
    <span :id="`${id}-d`" class="sr-only">{{ props.text }}</span>
    <Teleport to="body">
      <Transition name="hint">
        <div v-if="open" ref="tip" aria-hidden="true" class="fixed z-[140] overflow-y-auto rounded-card bg-night px-3.5 py-2.5 text-left text-sm font-normal leading-snug text-white shadow-lift ring-1 ring-white/10 [overflow-wrap:anywhere]" :style="style"
          @pointerenter="keep" @pointerleave="onLeave">{{ props.text }}</div>
      </Transition>
    </Teleport>
  </span>
</template>

<style scoped>
.hint-enter-active, .hint-leave-active { transition: opacity 0.14s ease, transform 0.2s var(--ease-out-expo); }
.hint-enter-from, .hint-leave-to { opacity: 0; transform: translateY(3px); }
@media (prefers-reduced-motion: reduce) { .hint-enter-active, .hint-leave-active { transition: opacity 0.1s linear; } .hint-enter-from, .hint-leave-to { transform: none; } }
</style>
