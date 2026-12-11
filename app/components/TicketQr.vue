<script setup lang="ts">
import QRCode from 'qrcode'

/**
 * A QR code. With `value` it is the real, scannable thing (a ticket: `LYK1:<code>`); with only `seed` it is
 * a sample pattern that only looks like one (the two-step set-up preview).
 */
const props = defineProps<{ value?: string; seed?: string; label?: string }>()
const { t } = useI18n()

const svg = ref('')
watch(() => props.value, async (v) => {
  if (!v) { svg.value = ''; return }
  try {
    // Medium error correction survives a cracked screen or a dim phone; margin 1 plus the white frame around it is the quiet zone.
    svg.value = await QRCode.toString(v, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark: '#0e2622', light: '#ffffff' } })
  } catch { svg.value = '' }
}, { immediate: true })

const N = 21
const cells = computed(() => {
  let h = 2166136261
  for (const c of props.seed ?? '') h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ (h >>> 13)) >>> 0) / 4294967296
  const out: { x: number; y: number }[] = []
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!inFinder(x, y) && rnd() > 0.5) out.push({ x, y })
  return out
})
const finders: [number, number][] = [[0, 0], [N - 7, 0], [0, N - 7]]
</script>

<template>
  <!-- The SVG is drawn by the qrcode library from our own value: no markup from anyone else gets in. -->
  <div v-if="value" class="h-full w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full" role="img" :aria-label="label || t('tickets.qrAria')" v-html="svg" />
  <svg v-else :viewBox="`-1 -1 ${N + 2} ${N + 2}`" class="h-full w-full" role="img" :aria-label="label || t('tickets.qrAria')">
    <rect x="-1" y="-1" :width="N + 2" :height="N + 2" fill="#fff" />
    <rect v-for="c in cells" :key="`${c.x}-${c.y}`" :x="c.x" :y="c.y" width="1" height="1" fill="#0e2622" />
    <g v-for="[fx, fy] in finders" :key="`${fx}${fy}`">
      <rect :x="fx" :y="fy" width="7" height="7" fill="#0e2622" /><rect :x="fx + 1" :y="fy + 1" width="5" height="5" fill="#fff" /><rect :x="fx + 2" :y="fy + 2" width="3" height="3" fill="#ff5709" />
    </g>
  </svg>
</template>
