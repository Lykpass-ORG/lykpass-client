<script setup lang="ts">
import { Clock } from 'lucide-vue-next'
const model = defineModel<string>({ required: true }) // HH:mm, 24-hour
const props = defineProps<{ label?: string; id?: string; minuteStep?: number }>()
const step = props.minuteStep ?? 5
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 280, estHeight: 300 })

const hours = Array.from({ length: 12 }, (_, i) => String(i + 1))
const minutes = Array.from({ length: 60 / step }, (_, i) => String(i * step).padStart(2, '0'))
const periods = ['AM', 'PM']
const split = (v: string) => { const [h = 19, m = 0] = v.split(':').map(Number); return { h12: h % 12 === 0 ? 12 : h % 12, m, p: h >= 12 ? 1 : 0 } }
const init = split(model.value || '19:00')
const hi = ref(init.h12 - 1)
const mi = ref(Math.round(init.m / step) % minutes.length)
const pi = ref(init.p)
const commit = () => { const h = ((hi.value + 1) % 12) + (pi.value ? 12 : 0); model.value = `${String(h).padStart(2, '0')}:${String(Number(minutes[mi.value]!)).padStart(2, '0')}` }
watch([hi, mi, pi], commit)
watch(() => model.value, (v) => { const s = split(v); hi.value = s.h12 - 1; mi.value = Math.round(s.m / step) % minutes.length; pi.value = s.p })
const display = computed(() => { const s = split(model.value || '19:00'); return `${s.h12}:${String(s.m).padStart(2, '0')} ${s.p ? 'PM' : 'AM'}` })
</script>

<template>
  <div>
    <button :id="id" ref="trigger" type="button" aria-haspopup="dialog" :aria-expanded="open" :aria-label="label"
      class="group flex w-full items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-3 text-left transition-[border-color,box-shadow] hover:border-mute/40 focus-visible:outline-none"
      :class="open ? 'border-brand shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand)_18%,transparent)]' : ''" @click="toggle">
      <span class="tabular">{{ display }}</span><Clock class="h-4 w-4 shrink-0 text-mute group-hover:text-ink" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="dialog" aria-label="Choose a time" class="pop-panel pointer-events-auto border border-line bg-surface/95 p-4 shadow-lift backdrop-blur-2xl"
            :class="sheet ? 'absolute inset-x-0 bottom-0 rounded-t-[28px] pb-8' : 'rounded-[22px]'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            <div class="relative">
              <div class="pointer-events-none absolute inset-x-0 top-1/2 h-10 -translate-y-1/2 rounded-[12px] bg-tint" aria-hidden="true" />
              <div class="relative flex gap-1 px-2">
                <UiTimeWheel v-model="hi" :items="hours" label="Hour" /><UiTimeWheel v-model="mi" :items="minutes" label="Minute" /><UiTimeWheel v-model="pi" :items="periods" label="AM or PM" />
              </div>
            </div>
            <div class="mt-3 flex justify-end border-t border-line pt-3"><button type="button" class="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-on-brand hover:bg-brand-deep" @click="close(true)">Done</button></div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
