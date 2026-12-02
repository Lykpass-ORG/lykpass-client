<script setup lang="ts">
import type { Forecast } from '~/composables/useForecast'
const props = defineProps<{ f: Forecast }>()
const W = 640, H = 240, PL = 44, PR = 12, PT = 12, PB = 28
const dMin = computed(() => props.f.past[0]?.d ?? -28)
const dMax = computed(() => props.f.future[props.f.future.length - 1]?.d ?? 1)
const yMax = computed(() => Math.max(props.f.capacity, props.f.finalHi, 1))
const x = (d: number) => PL + ((d - dMin.value) / (dMax.value - dMin.value)) * (W - PL - PR)
const y = (v: number) => PT + (1 - v / yMax.value) * (H - PT - PB)
const path = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ')
const pastLine = computed(() => path(props.f.past.map((p) => [x(p.d), y(p.v)])))
const mid = computed(() => path(props.f.future.map((p) => [x(p.d), y(p.mid)])))
const band = computed(() => path([...props.f.future.map((p) => [x(p.d), y(p.hi)] as [number, number]), ...[...props.f.future].reverse().map((p) => [x(p.d), y(p.lo)] as [number, number])]) + 'Z')
const ticks = computed(() => [0, 0.5, 1].map((t) => Math.round(yMax.value * t)))
</script>

<template>
  <figure>
    <svg :viewBox="`0 0 ${W} ${H}`" class="h-auto w-full" role="img" :aria-label="`Ticket sales forecast: ${f.sold} sold so far, expected ${f.finalLo} to ${f.finalHi} by the event, ${f.confidence.toLowerCase()} confidence.`">
      <g v-for="t in ticks" :key="t"><line :x1="PL" :x2="W - PR" :y1="y(t)" :y2="y(t)" stroke="var(--line)" /><text :x="PL - 8" :y="y(t) + 4" text-anchor="end" font-size="11" fill="var(--mute)">{{ t }}</text></g>
      <line :x1="PL" :x2="W - PR" :y1="y(f.capacity)" :y2="y(f.capacity)" stroke="var(--mute)" stroke-dasharray="4 4" />
      <text :x="W - PR" :y="y(f.capacity) - 5" text-anchor="end" font-size="11" fill="var(--mute)">Capacity {{ f.capacity }}</text>
      <path :d="band" fill="var(--brand)" fill-opacity=".18" />
      <path :d="mid" fill="none" stroke="var(--brand)" stroke-width="2" stroke-dasharray="6 5" />
      <path :d="pastLine" fill="none" stroke="var(--ink)" stroke-width="2.5" />
      <line :x1="x(0)" :x2="x(0)" :y1="PT" :y2="H - PB" stroke="var(--ink)" stroke-opacity=".35" />
      <circle :cx="x(0)" :cy="y(f.sold)" r="4.5" fill="var(--ink)" />
      <text :x="x(0) - 8" :y="H - 8" text-anchor="end" font-size="11" fill="var(--mute)">Today</text>
      <text :x="W - PR" :y="H - 8" text-anchor="end" font-size="11" fill="var(--mute)">Event</text>
    </svg>
    <figcaption class="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-mute">
      <span class="inline-flex items-center gap-1.5"><span class="h-0.5 w-5 bg-ink" /> Sold so far</span>
      <span class="inline-flex items-center gap-1.5"><span class="h-0.5 w-5 border-t-2 border-dashed border-brand" /> Expected</span>
      <span class="inline-flex items-center gap-1.5"><span class="h-3 w-5 rounded-sm bg-brand/20" /> Likely range</span>
    </figcaption>
  </figure>
</template>
