<script setup lang="ts">
import { Laptop, RotateCw, Smartphone, Ticket } from 'lucide-vue-next'
import type { useConnection } from '~/composables/useConnection'

/**
 * No connection. The line from this device to Lykpass is torn; it keeps checking by itself and, once
 * the connection is back, closes the tear, says so for a moment and hands back (`restored`).
 * `dismissable` adds "Keep this page open", for when it covers a page that is already loaded.
 */
const props = defineProps<{ lang: string; conn: ReturnType<typeof useConnection>; dismissable?: boolean }>()
const emit = defineEmits<{ dismiss: []; restored: [] }>()
const { t, locale } = useI18n()
const tx = (k: string, p: Record<string, unknown> = {}) => t(k, p, { locale: props.lang as typeof locale.value })

const ok = ref(false)
const phone = ref(false)
onMounted(() => { phone.value = matchMedia('(pointer: coarse)').matches })
watch(() => props.conn.offline.value, (off) => {
  if (off || ok.value) return
  ok.value = true
  setTimeout(() => emit('restored'), 1400)
})
const status = computed(() => {
  if (ok.value) return tx('status.offline.restored')
  if (props.conn.checking.value) return tx('status.offline.checking')
  if (props.conn.nextIn.value > 0) return tx('status.offline.nextIn', { s: props.conn.nextIn.value })
  return tx('status.offline.still')
})
const retry = () => { void props.conn.check() }
const tips = computed(() => [tx('status.offline.tip1'), tx('status.offline.tip2'), tx('status.offline.tip3')])
</script>

<template>
  <div class="mx-auto w-full max-w-[42rem] px-5 sm:px-8">
    <!-- This device → Lykpass, torn in the middle. -->
    <div class="status-rise" aria-hidden="true">
      <div class="flex items-center gap-3 sm:gap-5">
        <span class="grid h-12 w-12 shrink-0 place-items-center rounded-card bg-surface text-ink shadow-soft ring-1 ring-line sm:h-14 sm:w-14">
          <component :is="phone ? Smartphone : Laptop" class="h-5 w-5 sm:h-6 sm:w-6" :stroke-width="1.6" />
        </span>
        <div class="status-line flex-1" :data-ok="ok || undefined" :data-checking="conn.checking.value || undefined">
          <i class="seg-a" /><i class="seg-mid" /><i class="seg-b" />
          <span class="tear tear-a" /><span class="tear tear-b" />
          <span class="spark" />
        </div>
        <span class="grid h-12 w-12 shrink-0 place-items-center rounded-card bg-night text-brand shadow-soft transition-shadow duration-500 sm:h-14 sm:w-14" :class="ok ? 'ring-2 ring-ok ring-offset-2 ring-offset-paper' : 'ring-1 ring-line'">
          <Ticket class="h-5 w-5 sm:h-6 sm:w-6" :stroke-width="1.8" />
        </span>
      </div>
      <div class="mt-2.5 flex justify-between gap-4">
        <span class="meta">{{ tx('status.offline.device') }}</span>
        <span class="meta">Lykpass</span>
      </div>
    </div>

    <p class="status-rise meta mt-12 flex items-center gap-2 sm:mt-16" style="--d: 80ms"><span class="h-2 w-2 rounded-[2px]" :class="ok ? 'bg-ok' : 'bg-brand'" />{{ ok ? tx('status.offline.eyebrowOk') : tx('status.offline.eyebrow') }}</p>
    <h1 id="offline-title" class="status-rise mt-3 text-[clamp(3rem,11vw,5.5rem)] leading-[0.92]" style="--d: 140ms">{{ ok ? tx('status.offline.titleOk') : tx('status.offline.title') }}</h1>
    <p class="status-rise mt-5 max-w-[34rem] text-lg leading-relaxed text-mute" style="--d: 200ms">{{ ok ? tx('status.offline.bodyOk') : tx('status.offline.body') }}</p>

    <p class="status-rise mt-6 flex items-center gap-2.5 font-mono text-sm tabular text-ink-2" style="--d: 240ms" role="status" aria-live="polite">
      <span class="relative grid h-2.5 w-2.5 place-items-center" aria-hidden="true">
        <span class="h-2.5 w-2.5 rounded-full" :class="ok ? 'bg-ok' : conn.checking.value ? 'bg-brand live-dot' : 'bg-mute/50'" />
      </span>
      {{ status }}
    </p>

    <div class="status-rise mt-8 flex flex-wrap gap-3 transition-opacity duration-300" :class="ok ? 'pointer-events-none opacity-0' : ''" style="--d: 280ms">
      <UiAppButton size="lg" data-autofocus @click="retry">
        <RotateCw class="h-4 w-4" :class="conn.checking.value ? 'animate-spin motion-reduce:animate-none' : ''" aria-hidden />{{ conn.checking.value ? tx('status.offline.checkingShort') : tx('status.offline.retry') }}
      </UiAppButton>
      <UiAppButton v-if="dismissable" size="lg" variant="outline" @click="emit('dismiss')">{{ tx('status.offline.keep') }}</UiAppButton>
    </div>

    <!-- Three things to try, printed as a strip of ticket stock. -->
    <ol class="status-rise relative mt-12 grid rounded-card bg-surface ring-1 ring-line sm:mt-16 sm:grid-cols-3" style="--d: 340ms" :aria-label="tx('status.offline.tipsLabel')">
      <li v-for="(tip, i) in tips" :key="i" class="relative px-5 py-4" :class="i ? 'border-t-[1.5px] border-dashed border-line sm:border-l-[1.5px] sm:border-t-0' : ''">
        <template v-if="i">
          <span class="ticket-notch ticket-notch-t -left-[8px] hidden sm:block" aria-hidden="true" /><span class="ticket-notch ticket-notch-b -left-[8px] hidden sm:block" aria-hidden="true" />
        </template>
        <span class="font-mono text-xs text-brand-ink">{{ String(i + 1).padStart(2, '0') }}</span>
        <p class="mt-1 text-[0.95rem] leading-snug text-ink">{{ tip }}</p>
      </li>
    </ol>
  </div>
</template>
