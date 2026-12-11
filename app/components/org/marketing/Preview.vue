<script setup lang="ts">
import { ChevronDown, LoaderCircle } from 'lucide-vue-next'
import type { ApiEmailPreview } from '~/utils/api'

/**
 * The email as it will arrive: the line an inbox shows, then the email itself in a frame that runs no
 * scripts and opens no links. The frame grows to its content, so only the page (or the column) scrolls.
 * Where it sits between writing and sending (below xl) only its top shows until asked for, so the send
 * button is never a long scroll away.
 */
const props = defineProps<{ preview: ApiEmailPreview | null; busy: boolean; failed: boolean }>()
const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()
const id = useId()
const frame = ref<HTMLIFrameElement | null>(null)
const height = ref(560)
/** Below xl: the whole email, or just its top. */
const whole = ref(false)
const tall = computed(() => height.value > 520)
const root = ref<HTMLElement | null>(null)
const fold = () => { whole.value = !whole.value; if (!whole.value) nextTick(() => root.value?.scrollIntoView({ block: 'nearest' })) }
let watching: ResizeObserver | null = null
const measure = () => {
  const body = frame.value?.contentDocument?.body
  const first = body?.querySelector('table') ?? body
  if (first) height.value = Math.ceil(first.getBoundingClientRect().height) + 8
}
const onLoad = () => {
  watching?.disconnect()
  const el = frame.value?.contentDocument?.body?.querySelector('table')
  if (!el) return
  measure()
  watching = new ResizeObserver(measure) // its pictures and fonts arrive later
  watching.observe(el)
}
onBeforeUnmount(() => watching?.disconnect())
const initial = computed(() => (props.preview?.from_name ?? '').trim().charAt(0).toUpperCase())
</script>

<template>
  <div ref="root" class="scroll-mt-20 overflow-hidden rounded-panel bg-surface ring-1 ring-sep" :aria-busy="busy || undefined">
    <template v-if="preview">
      <div class="flex items-center gap-3 border-b border-sep px-4 py-3">
        <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint-2 font-display text-lg font-semibold" aria-hidden="true">{{ initial }}</span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold">{{ preview.from_name }}</p>
          <p class="truncate text-sm">{{ preview.subject }}</p>
        </div>
        <LoaderCircle v-if="busy" class="h-4 w-4 shrink-0 animate-spin text-mute motion-reduce:animate-none" aria-hidden />
      </div>
      <p v-if="failed" class="border-b border-sep bg-bad-tint px-4 py-2 text-sm text-bad" role="alert">{{ t('mkt.preview.failed') }} <button type="button" class="font-semibold underline" @click="emit('retry')">{{ t('common.retry') }}</button></p>
      <!-- A tall email scrolls inside the column on a wide screen; below that it is part of the page, folded until opened. -->
      <div :id="`${id}-mail`" class="relative overscroll-contain xl:max-h-[calc(100dvh-15rem)] xl:overflow-y-auto" :class="tall && !whole ? 'max-xl:max-h-[24rem] max-xl:overflow-hidden max-xl:[mask-image:linear-gradient(#000_75%,transparent)]' : ''" tabindex="0" role="region" :aria-label="t('mkt.preview.title')">
        <iframe ref="frame" :srcdoc="preview.html" :title="t('mkt.preview.title')" sandbox="allow-same-origin" tabindex="-1" scrolling="no" class="pointer-events-none block w-full border-0" :style="{ height: `${height}px`, colorScheme: 'light' }" @load="onLoad" />
      </div>
      <button v-if="tall" type="button" class="flex min-h-12 w-full items-center justify-center gap-2 border-t border-sep px-4 py-2 text-sm font-semibold hover:bg-tint xl:hidden" :aria-expanded="whole" :aria-controls="`${id}-mail`" @click="fold">{{ t(whole ? 'mkt.preview.less' : 'mkt.preview.more') }} <ChevronDown class="h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none" :class="whole ? 'rotate-180' : ''" aria-hidden /></button>
    </template>
    <div v-else-if="failed" class="p-8 text-center" role="alert"><p class="text-sm text-mute">{{ t('mkt.preview.failed') }}</p><UiAppButton variant="soft" class="mt-3" @click="emit('retry')">{{ t('common.retry') }}</UiAppButton></div>
    <div v-else class="space-y-3 p-4"><div class="skel h-10 rounded-ctl" /><div class="skel h-48 rounded-ctl" /><div class="skel h-24 rounded-ctl" /></div>
  </div>
</template>
