<script setup lang="ts">
import { ChevronLeft, ChevronRight, CircleCheck, Sun, X } from 'lucide-vue-next'
import type { ApiOrderEvent, ApiTicket } from '~/utils/api'

/*
 * The ticket, held up at the door: one code as large as the screen allows, the name on it, and nothing else.
 * Always black on white whatever the theme, and the screen stays awake while it is open. With several tickets,
 * swipe or use the arrows; it opens on the first one that has not been scanned yet, or on `start`.
 * Keep it mounted and switch `open`: what happens on opening hangs on that change.
 */
const props = defineProps<{ event: Pick<ApiOrderEvent, 'title' | 'timezone'>; tickets: ApiTicket[]; start?: string }>()
const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)

const list = computed(() => props.tickets.filter((x) => x.code))
const at = ref(0)
const current = computed(() => list.value[Math.min(at.value, list.value.length - 1)])
const turn = (d: number) => { const n = list.value.length; if (n > 1) at.value = (at.value + d + n) % n }
const close = () => { open.value = false }

let touch: { x: number; y: number } | null = null
const down = (e: PointerEvent) => { touch = { x: e.clientX, y: e.clientY } }
const up = (e: PointerEvent) => {
  if (!touch) return
  const dx = e.clientX - touch.x
  const dy = e.clientY - touch.y
  touch = null
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1)
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') { e.stopPropagation(); close() }
  if (e.key === 'ArrowRight') turn(1)
  if (e.key === 'ArrowLeft') turn(-1)
}

// A phone that dims or locks in the queue is the usual trouble at the door. The browser lets go of the lock
// when the page is hidden, so it is taken again on coming back. Where it isn't supported, nothing happens.
let lock: WakeLockSentinel | null = null
const wake = async () => {
  if (!open.value || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
  try {
    const got = await navigator.wakeLock.request('screen')
    if (open.value) lock = got
    else void got.release()
  } catch { /* low battery, or not allowed */ }
}
let held = ''
const leave = () => {
  document.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', wake)
  document.documentElement.style.overflow = held
  void lock?.release()
  lock = null
}
watch(open, (v) => {
  if (!v) return leave()
  const wanted = list.value.findIndex((x) => (props.start ? x.id === props.start : !x.checked_in_at))
  at.value = Math.max(0, wanted)
  held = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  document.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', wake)
  void wake()
})
onBeforeUnmount(() => { if (open.value) leave() })
const round = 'grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#0e2622]/[0.07] transition-colors hover:bg-[#0e2622]/[0.13]'
</script>

<template>
  <Teleport to="body">
    <Transition name="door">
      <div v-if="open && current" ref="panel" class="fixed inset-0 z-[130] flex touch-pan-y select-none flex-col overflow-y-auto overscroll-contain bg-white text-[#0e2622] [color-scheme:light]" role="dialog" aria-modal="true" :aria-label="t('me.door.title', { title: event.title })" @pointerdown="down" @pointerup="up" @pointercancel="touch = null">
        <header class="mx-auto flex w-full max-w-2xl shrink-0 items-start justify-between gap-4 px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <p class="line-clamp-2 min-w-0 pt-1.5 font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ event.title }}</p>
          <button type="button" :class="round" :aria-label="t('common.close')" data-autofocus @click="close"><X class="h-5 w-5" aria-hidden /></button>
        </header>
        <div class="flex flex-1 flex-col items-center justify-center px-5 py-4 text-center">
          <div :key="current.id" class="door-code aspect-square w-[min(84vw,50dvh,27rem)]"><TicketQr :value="ticketQrText(current.code!)" :label="t('tickets.qrFor', { name: current.holder_name })" /></div>
          <div aria-live="polite" class="w-full max-w-md">
            <p class="mt-3 font-display text-3xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ current.holder_name }}</p>
            <p class="mt-1 text-[#0e2622]/75 [overflow-wrap:anywhere]">{{ current.tier_name }}<template v-if="current.admits > 1"> · {{ t('tickets.people', current.admits) }}</template></p>
            <p v-if="current.checked_in_at" class="mt-3 inline-flex items-center gap-2 rounded-ctl bg-[#dff3e6] px-3 py-1.5 text-sm font-semibold text-[#0b5a34]"><CircleCheck class="h-4 w-4 shrink-0" aria-hidden /> {{ t('me.door.scanned', { time: fmtTime(current.checked_in_at, event.timezone) }) }}</p>
            <p v-else class="mt-2 select-text font-mono text-sm tracking-wider text-[#0e2622]/75">{{ groupCode(current.code!) }}</p>
          </div>
        </div>
        <footer class="mx-auto w-full max-w-md shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div v-if="list.length > 1" class="flex items-center justify-between gap-3">
            <button type="button" :class="round" :aria-label="t('tickets.prev')" @click="turn(-1)"><ChevronLeft class="h-5 w-5" aria-hidden /></button>
            <span class="tabular font-medium" aria-live="polite">{{ t('tickets.nOfM', { n: at + 1, m: list.length }) }}</span>
            <button type="button" :class="round" :aria-label="t('tickets.next')" @click="turn(1)"><ChevronRight class="h-5 w-5" aria-hidden /></button>
          </div>
          <p class="mt-4 flex items-start justify-center gap-2 text-left text-sm text-[#0e2622]/75"><Sun class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('me.door.tip') }}</p>
        </footer>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.door-enter-active, .door-leave-active { transition: opacity 0.18s ease; }
.door-enter-from, .door-leave-to { opacity: 0; }
.door-enter-active .door-code { transition: transform 0.32s var(--ease-out-expo); }
.door-enter-from .door-code { transform: scale(0.9); }
@media (prefers-reduced-motion: reduce) { .door-enter-active .door-code { transition: none; } .door-enter-from .door-code { transform: none; } }
</style>
