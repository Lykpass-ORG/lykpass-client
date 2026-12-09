<script setup lang="ts">
/** Signs the dashboard out after inactivity, with a warning and a way to stay. */
const props = withDefaults(defineProps<{ minutes?: number; warnSeconds?: number }>(), { minutes: 15, warnSeconds: 60 })
const { t } = useI18n()
const localePath = useLocalePath()
const toast = useToast()
const warn = ref(false)
const left = ref(props.warnSeconds)
let last = Date.now()
let timer: ReturnType<typeof setInterval> | undefined
const bump = () => { if (!warn.value) last = Date.now() }
const stay = () => { warn.value = false; last = Date.now() }
const out = () => { warn.value = false; toast.push(t('org.idle.signedOut'), { tone: 'warn' }); navigateTo(localePath('/')) }
onMounted(() => {
  for (const e of ['mousemove', 'keydown', 'touchstart', 'scroll', 'click']) window.addEventListener(e, bump, { passive: true })
  timer = setInterval(() => {
    const idle = (Date.now() - last) / 1000
    const limit = props.minutes * 60
    if (idle >= limit) { clearInterval(timer); out() }
    else if (idle >= limit - props.warnSeconds) { warn.value = true; left.value = Math.max(0, Math.round(limit - idle)) }
  }, 1000)
})
onBeforeUnmount(() => { clearInterval(timer); for (const e of ['mousemove', 'keydown', 'touchstart', 'scroll', 'click']) window.removeEventListener(e, bump) })
</script>

<template>
  <Teleport to="body">
    <div v-if="warn" class="fixed inset-0 z-[130] grid place-items-center p-6" role="alertdialog" aria-modal="true" aria-labelledby="id-h">
      <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" />
      <div class="relative w-full max-w-sm rounded-panel bg-surface p-6 text-center shadow-lift"><h2 id="id-h" class="font-display text-2xl font-semibold">{{ t('org.idle.title') }}</h2><i18n-t keypath="org.idle.text" tag="p" scope="global" :plural="left" class="mt-2 text-sm text-mute"><template #n><strong class="tabular">{{ left }}</strong></template></i18n-t><UiAppButton size="lg" block class="mt-5" data-autofocus @click="stay">{{ t('org.idle.stay') }}</UiAppButton></div>
    </div>
  </Teleport>
</template>
