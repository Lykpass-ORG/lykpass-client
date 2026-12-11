<script setup lang="ts">
import { Clock } from 'lucide-vue-next'
const model = defineModel<string>({ required: true }) // HH:mm, 24-hour
const props = defineProps<{ label?: string; id?: string; minuteStep?: number }>()
const step = props.minuteStep ?? 5
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 280, estHeight: 300 })

// English (en-NG) uses a 12-hour clock with an AM/PM wheel; French, German and Spanish use 24 hours.
const { t } = useI18n()
const h24 = computed(() => intlLocale() !== 'en-NG')
const hours = Array.from({ length: 12 }, (_, i) => String(i + 1))
const hours24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const minutes = Array.from({ length: 60 / step }, (_, i) => String(i * step).padStart(2, '0'))
const periods = ['AM', 'PM']
const split = (v: string) => { const [h = 19, m = 0] = v.split(':').map(Number); return { h, m } }
const init = split(model.value || '19:00')
const h = ref(init.h) // 0-23
const mi = ref(Math.round(init.m / step) % minutes.length)
const hi = computed({ get: () => (h.value % 12 === 0 ? 12 : h.value % 12) - 1, set: (i: number) => { h.value = ((i + 1) % 12) + (h.value >= 12 ? 12 : 0) } })
const pi = computed({ get: () => (h.value >= 12 ? 1 : 0), set: (p: number) => { h.value = (h.value % 12) + (p ? 12 : 0) } })
const commit = () => { model.value = `${String(h.value).padStart(2, '0')}:${String(Number(minutes[mi.value]!)).padStart(2, '0')}` }
watch([h, mi], commit)
watch(() => model.value, (v) => { const s = split(v); h.value = s.h; mi.value = Math.round(s.m / step) % minutes.length })
const display = computed(() => {
  const s = split(model.value || '19:00'), mm = String(s.m).padStart(2, '0')
  return h24.value ? `${String(s.h).padStart(2, '0')}:${mm}` : `${s.h % 12 === 0 ? 12 : s.h % 12}:${mm} ${s.h >= 12 ? 'PM' : 'AM'}`
})
</script>

<template>
  <div>
    <button :id="id" ref="trigger" type="button" aria-haspopup="dialog" :aria-expanded="open" :aria-label="label"
      class="group flex w-full items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 text-left field-draw hover:border-mute/40 focus-visible:outline-none"
      :class="open ? 'is-drawn bg-tint' : ''" @click="toggle">
      <span class="tabular">{{ display }}</span><Clock class="h-4 w-4 shrink-0 text-mute group-hover:text-ink" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <!-- z-[125]: above any dialog it sits in (dialogs are z-[120]), below confirm/idle prompts. -->
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="dialog" :aria-label="t('ui.timePicker.choose')" class="pop-panel pointer-events-auto border border-line bg-surface/95 p-4 shadow-lift backdrop-blur-2xl"
            :class="sheet ? 'absolute inset-x-0 bottom-0 rounded-t-panel pb-[max(1.25rem,env(safe-area-inset-bottom))]' : 'rounded-panel'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            <div class="relative">
              <div class="pointer-events-none absolute inset-x-0 top-1/2 h-10 -translate-y-1/2 rounded-card bg-tint" aria-hidden="true" />
              <div class="relative flex gap-1 px-2">
                <template v-if="h24"><UiTimeWheel v-model="h" :items="hours24" :label="t('ui.timePicker.hour')" /><UiTimeWheel v-model="mi" :items="minutes" :label="t('ui.timePicker.minute')" /></template>
                <template v-else><UiTimeWheel v-model="hi" :items="hours" :label="t('ui.timePicker.hour')" /><UiTimeWheel v-model="mi" :items="minutes" :label="t('ui.timePicker.minute')" /><UiTimeWheel v-model="pi" :items="periods" :label="t('ui.timePicker.period')" /></template>
              </div>
            </div>
            <div class="mt-3 flex justify-end border-t border-line pt-3"><button type="button" class="rounded-ctl bg-brand px-5 py-2 text-sm font-semibold text-on-brand hover:bg-brand-deep active:bg-brand-deep max-sm:min-h-12 max-sm:w-full max-sm:text-base" @click="close(true)">{{ t('common.done') }}</button></div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
