<script setup lang="ts">
import { CameraOff, Flashlight } from 'lucide-vue-next'

/**
 * The phone's back camera, reading QR codes. Uses the browser's own BarcodeDetector where there is one
 * (Chrome on Android) and jsQR elsewhere (iPhone Safari). Emits each code once; the same code again only
 * after a pause, so a ticket held in front of the camera isn't sent twice.
 */
const props = defineProps<{ paused?: boolean }>()
const emit = defineEmits<{ code: [text: string] }>()
const { t } = useI18n()

const video = ref<HTMLVideoElement | null>(null)
const state = ref<'starting' | 'running' | 'denied' | 'unsupported'>('starting')
const torch = ref(false)
const canTorch = ref(false)
let stream: MediaStream | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let last = { text: '', at: 0 }
const canvas = import.meta.client ? document.createElement('canvas') : null

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
let detector: Detector | null = null
let jsqr: ((data: Uint8ClampedArray, w: number, h: number, o?: { inversionAttempts: 'dontInvert' }) => { data: string } | null) | null = null

const read = async (): Promise<string | null> => {
  const v = video.value
  if (!v || v.readyState < 2 || !v.videoWidth) return null
  if (detector) {
    const found = await detector.detect(v)
    return found[0]?.rawValue ?? null
  }
  if (!jsqr || !canvas) return null
  // A centred square is enough: that's where people hold the ticket, and it is four times less work.
  const side = Math.min(v.videoWidth, v.videoHeight, 720)
  canvas.width = side; canvas.height = side
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, side, side)
  return jsqr(ctx.getImageData(0, 0, side, side).data, side, side, { inversionAttempts: 'dontInvert' })?.data ?? null
}
const tick = async () => {
  if (state.value !== 'running') return
  if (!props.paused) {
    try {
      const text = await read()
      const now = Date.now()
      if (text && (text !== last.text || now - last.at > 4000)) { last = { text, at: now }; emit('code', text) }
    } catch { /* one bad frame */ }
  }
  timer = setTimeout(tick, 180)
}

const start = async () => {
  state.value = 'starting'
  if (!navigator.mediaDevices?.getUserMedia) { state.value = 'unsupported'; return }
  try {
    const W = window as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }
    if (W.BarcodeDetector && (await W.BarcodeDetector.getSupportedFormats?.())?.includes('qr_code')) detector = new W.BarcodeDetector({ formats: ['qr_code'] })
    else jsqr = (await import('jsqr')).default
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
    const v = video.value
    if (!v) { stop(); return }
    v.srcObject = stream
    await v.play()
    const track = stream.getVideoTracks()[0]
    canTorch.value = !!(track?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch
    state.value = 'running'
    void tick()
  } catch (e) {
    state.value = (e as DOMException)?.name === 'NotAllowedError' ? 'denied' : 'unsupported'
  }
}
const stop = () => {
  if (timer) clearTimeout(timer)
  stream?.getTracks().forEach((tr) => tr.stop())
  stream = null
}
const toggleTorch = async () => {
  const track = stream?.getVideoTracks()[0]
  if (!track) return
  torch.value = !torch.value
  try { await track.applyConstraints({ advanced: [{ torch: torch.value } as MediaTrackConstraintSet] }) } catch { torch.value = false }
}
onMounted(start)
onBeforeUnmount(stop)
</script>

<template>
  <div class="relative aspect-square w-full overflow-hidden rounded-card bg-night sm:aspect-[4/3]">
    <video ref="video" class="h-full w-full object-cover" muted playsinline autoplay aria-hidden="true" />
    <!-- Where to hold the ticket -->
    <div v-if="state === 'running'" class="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
      <div class="aspect-square w-3/5 rounded-[1.25rem] shadow-[0_0_0_100vmax_rgba(0,0,0,0.35)] ring-2 ring-white/90" :class="paused ? 'opacity-40' : ''" />
    </div>
    <div v-if="state === 'starting'" class="absolute inset-0 grid place-items-center text-sm text-white/80">{{ t('door.camera.starting') }}</div>
    <div v-else-if="state !== 'running'" class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
      <CameraOff class="h-8 w-8" :stroke-width="1.5" aria-hidden />
      <p class="max-w-xs text-sm">{{ state === 'denied' ? t('door.camera.denied') : t('door.camera.unsupported') }}</p>
      <button v-if="state === 'denied'" type="button" class="min-h-10 rounded-ctl bg-white/15 px-4 text-sm font-semibold hover:bg-white/25" @click="start">{{ t('common.retry') }}</button>
    </div>
    <button v-if="canTorch" type="button" class="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full text-white backdrop-blur" :class="torch ? 'bg-brand' : 'bg-black/40'" :aria-pressed="torch" :aria-label="t('door.camera.torch')" @click="toggleTorch"><Flashlight class="h-5 w-5" aria-hidden /></button>
  </div>
</template>
