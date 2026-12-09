<script setup lang="ts">
// Photo backdrop for the auth panel: slides crossfade while the visible one drifts in slowly.
export interface ArtSlide { src: string, position?: string }
const props = withDefaults(defineProps<{ slides: ArtSlide[], interval?: number }>(), { interval: 6500 })
const index = defineModel<number>('index', { default: 0 })
const ready = ref(false)
let timer: ReturnType<typeof setInterval> | undefined

function stop() { if (timer) clearInterval(timer); timer = undefined }
function start() {
  stop()
  if (props.slides.length < 2 || document.hidden) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  timer = setInterval(() => { index.value = (index.value + 1) % props.slides.length }, props.interval)
}
onMounted(() => {
  index.value = 0
  requestAnimationFrame(() => { ready.value = true })
  start()
  document.addEventListener('visibilitychange', start)
})
onBeforeUnmount(() => { stop(); document.removeEventListener('visibilitychange', start) })
</script>

<template>
  <div class="art-slides absolute inset-0" aria-hidden="true">
    <img
      v-for="(s, i) in slides" :key="s.src" :src="s.src" alt="" decoding="async" :loading="i === 0 ? 'eager' : 'lazy'"
      class="absolute inset-0 h-full w-full object-cover" :class="{ on: i === index, drift: ready && i === index }"
      :style="{ objectPosition: s.position || 'center' }"
    >
  </div>
</template>

<style scoped>
.art-slides img {
  opacity: 0;
  transform: scale(1);
  transition: opacity 1.6s ease-in-out, transform 0s linear 1.6s;
  will-change: opacity, transform;
}
.art-slides img.on { opacity: 1; }
/* The photograph holds still; only the cross-fade moves. */
.art-slides img.drift { transition: opacity 1.6s ease-in-out; }
@media (prefers-reduced-motion: reduce) {
  .art-slides img, .art-slides img.drift { transform: none; transition: opacity 0.4s linear; }
}
</style>
