<script setup lang="ts">
/**
 * The ticket on the not-found and error pages: a Lykpass ticket for a page that does not exist,
 * stamped in orange ink. The stub's barcode is drawn from the address that was asked for, so every
 * missing page prints its own ticket, the same on the server and in the browser.
 * On a mouse it leans a few degrees toward the pointer; never with reduced motion.
 */
const props = defineProps<{ code: string; stamp: string; admit: string; serial: string; seed: string; rows: { label: string; value: string; mono?: boolean }[] }>()
const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const bars = computed(() => {
  let h = hash(props.seed || '/') || 1
  const out: { y: number; h: number }[] = []
  let y = 0
  while (y < 92) {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h >>>= 0
    const w = 0.8 + (h % 4) * 0.7
    out.push({ y: Math.round(y * 10) / 10, h: Math.round(w * 10) / 10 })
    y += w + 1 + ((h >>> 8) % 3) * 0.6
  }
  return out
})

const card = ref<HTMLElement | null>(null)
let off: (() => void) | undefined
onMounted(() => {
  const el = card.value
  if (!el || !matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let raf = 0
  const move = (e: PointerEvent) => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - (r.left + r.width / 2)) / innerWidth
      const y = (e.clientY - (r.top + r.height / 2)) / innerHeight
      el.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`)
      el.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`)
    })
  }
  const leave = () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg') }
  addEventListener('pointermove', move, { passive: true })
  document.documentElement.addEventListener('pointerleave', leave)
  off = () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave) }
})
onBeforeUnmount(() => off?.())
</script>

<template>
  <div class="status-ticket-stage" aria-hidden="true">
    <div ref="card" class="status-ticket relative flex w-full rounded-panel bg-surface text-ink shadow-lift ring-1 ring-line">
      <!-- The body: what the ticket is for. -->
      <div class="relative min-w-0 flex-1 p-5 sm:p-7">
        <div class="flex items-center justify-between gap-3">
          <span class="flex min-w-0 items-center gap-2 font-mono text-xs text-mute"><span class="h-2 w-2 shrink-0 rounded-[2px] bg-brand" />{{ admit }}</span>
          <span class="meta shrink-0 max-sm:hidden">{{ serial }}</span>
        </div>
        <div class="relative mt-3 sm:mt-4">
          <p class="stub-day text-[clamp(5.5rem,22vw,9.5rem)] tracking-[-0.02em] text-ink">{{ code }}</p>
          <div class="status-stamp absolute -right-1 top-[58%] sm:right-0">
            <span class="block whitespace-nowrap rounded-[7px] border-[3.5px] border-current px-3.5 pb-1 pt-1.5 font-display text-[clamp(1.7rem,6.5vw,2.6rem)] font-semibold uppercase leading-none tracking-[0.04em]" :style="{ filter: `url(#ink-${uid})` }">{{ stamp }}</span>
          </div>
        </div>
        <div class="perf-x mt-4 sm:mt-5" />
        <dl class="mt-4 grid gap-x-4 gap-y-3 min-[420px]:grid-cols-2 sm:mt-5">
          <div v-for="r in rows" :key="r.label" class="min-w-0" :class="r.mono ? 'min-[420px]:col-span-2' : ''">
            <dt class="meta">{{ r.label }}</dt>
            <dd class="mt-0.5 font-medium" :class="r.mono ? 'truncate font-mono text-sm' : 'text-[0.95rem] hyphens-auto [overflow-wrap:break-word]'">{{ r.value }}</dd>
          </div>
        </dl>
      </div>
      <!-- The stub: torn off at the door, here it has nothing to let in. -->
      <div class="relative flex w-14 shrink-0 flex-col items-center justify-between gap-3 border-l-[1.5px] border-dashed border-line py-5 sm:w-24 sm:py-7">
        <span class="ticket-notch ticket-notch-t -left-[8px]" style="--notch: var(--paper)" /><span class="ticket-notch ticket-notch-b -left-[8px]" style="--notch: var(--paper)" />
        <span class="stub-day text-2xl text-brand-ink sm:text-3xl">{{ code.slice(0, 1) }}</span>
        <svg viewBox="0 0 14 92" class="h-28 w-5 text-ink sm:h-48 sm:w-8" preserveAspectRatio="none">
          <rect v-for="(b, i) in bars" :key="i" x="0" :y="b.y" width="14" :height="b.h" fill="currentColor" />
        </svg>
        <span class="meta rotate-180 whitespace-nowrap [writing-mode:vertical-rl] max-sm:hidden">{{ seed.length > 22 ? `${seed.slice(0, 21)}…` : seed }}</span>
      </div>
    </div>
    <!-- Stamped ink: speckled where the stamp missed the paper, edges a little rough. -->
    <svg width="0" height="0" class="absolute">
      <filter :id="`ink-${uid}`" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 2.2" result="holes" />
        <feComposite in="SourceGraphic" in2="holes" operator="in" result="speckled" />
        <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed="3" result="w" />
        <feDisplacementMap in="speckled" in2="w" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  </div>
</template>
