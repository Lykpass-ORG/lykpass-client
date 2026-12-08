<script setup lang="ts">
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next'
const model = defineModel<string>({ required: true }) // YYYY-MM-DD
const props = defineProps<{ label?: string; id?: string; min?: string; placeholder?: string }>()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 328, estHeight: 380 })
const { t } = useI18n()

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y!, m! - 1, d!) }
const today = iso(new Date())
const view = ref(model.value ? parse(model.value) : new Date())
const focusDate = ref(model.value || today)
watch(open, (v) => { if (v) { view.value = model.value ? parse(model.value) : new Date(); focusDate.value = model.value || (props.min && props.min > today ? props.min : today); nextTick(focusCell) } })

// Dates here are local calendar days, so format them without a time zone, in the active language.
const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(), opts)
const monthLabel = computed(() => fmt({ month: 'long', year: 'numeric' }).format(view.value))
// Weeks start on Monday (en-NG, fr, de and es all do); 1 Jan 2024 was a Monday.
const weekdays = computed(() => { const f = fmt({ weekday: 'narrow' }); return Array.from({ length: 7 }, (_, i) => f.format(new Date(2024, 0, 1 + i))) })
const fullFmt = computed(() => fmt({ dateStyle: 'full' }))
const cells = computed(() => {
  const y = view.value.getFullYear(), m = view.value.getMonth()
  const first = new Date(y, m, 1)
  const lead = (first.getDay() + 6) % 7 // Monday first
  const days = new Date(y, m + 1, 0).getDate()
  const out: ({ date: string; n: number } | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= days; d++) out.push({ date: iso(new Date(y, m, d)), n: d })
  while (out.length % 7) out.push(null)
  return out
})
const display = computed(() => (model.value ? fmt({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(parse(model.value)) : ''))
const disabled = (d: string) => !!props.min && d < props.min
const shift = (n: number) => { const d = new Date(view.value); d.setMonth(d.getMonth() + n, 1); view.value = d }
const pick = (d: string) => { if (disabled(d)) return; model.value = d; close(true) }
const focusCell = () => panel.value?.querySelector<HTMLElement>(`[data-date="${focusDate.value}"]`)?.focus()
const onGridKey = (e: KeyboardEvent) => {
  const delta = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key]
  if (delta === undefined) return
  e.preventDefault()
  const d = parse(focusDate.value); d.setDate(d.getDate() + delta)
  focusDate.value = iso(d)
  if (d.getMonth() !== view.value.getMonth() || d.getFullYear() !== view.value.getFullYear()) view.value = new Date(d.getFullYear(), d.getMonth(), 1)
  nextTick(focusCell)
}
const goToday = () => { view.value = new Date(); focusDate.value = today; nextTick(focusCell) }
</script>

<template>
  <div>
    <button :id="id" ref="trigger" type="button" aria-haspopup="dialog" :aria-expanded="open" :aria-label="label"
      class="group flex w-full items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-3 text-left transition-[border-color,box-shadow] hover:border-mute/40 focus-visible:outline-none"
      :class="open ? 'border-brand shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand)_18%,transparent)]' : ''" @click="toggle">
      <span class="truncate" :class="display ? '' : 'text-mute'">{{ display || placeholder || t('ui.datePicker.choose') }}</span>
      <CalendarDays class="h-4 w-4 shrink-0 text-mute group-hover:text-ink" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="dialog" :aria-label="t('ui.datePicker.choose')" class="pop-panel pointer-events-auto border border-line bg-surface/95 p-4 shadow-lift backdrop-blur-2xl"
            :class="sheet ? 'absolute inset-x-0 bottom-0 rounded-t-[28px] pb-8' : 'rounded-[22px]'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            <div class="flex items-center justify-between px-1 pb-3">
              <p class="font-display text-lg font-bold tracking-tight" aria-live="polite">{{ monthLabel }}</p>
              <div class="flex items-center gap-1">
                <button type="button" class="grid h-9 w-9 place-items-center rounded-full text-brand-ink hover:bg-tint" :aria-label="t('ui.datePicker.prevMonth')" @click="shift(-1)"><ChevronLeft class="h-5 w-5" aria-hidden /></button>
                <button type="button" class="grid h-9 w-9 place-items-center rounded-full text-brand-ink hover:bg-tint" :aria-label="t('ui.datePicker.nextMonth')" @click="shift(1)"><ChevronRight class="h-5 w-5" aria-hidden /></button>
              </div>
            </div>
            <div class="grid grid-cols-7 pb-1 text-center text-[0.7rem] font-semibold uppercase tracking-wide text-mute" aria-hidden="true"><span v-for="(d, i) in weekdays" :key="i">{{ d }}</span></div>
            <div class="grid grid-cols-7 gap-y-1" role="grid" @keydown="onGridKey">
              <template v-for="(c, i) in cells" :key="i">
                <span v-if="!c" />
                <button v-else type="button" :data-date="c.date" :tabindex="c.date === focusDate ? 0 : -1" :disabled="disabled(c.date)" :aria-selected="c.date === model" :aria-label="fullFmt.format(parse(c.date))"
                  class="mx-auto grid h-10 w-10 place-items-center rounded-full text-[0.95rem] tabular transition-colors disabled:cursor-not-allowed disabled:text-mute/35"
                  :class="c.date === model ? 'bg-brand font-semibold text-on-brand' : c.date === today ? 'font-semibold text-brand-ink hover:bg-tint' : 'hover:bg-tint'" @click="pick(c.date)">{{ c.n }}</button>
              </template>
            </div>
            <div class="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm font-semibold">
              <button type="button" class="rounded-full px-3 py-1.5 text-brand-ink hover:bg-tint" @click="goToday">{{ t('ui.datePicker.today') }}</button>
              <button type="button" class="rounded-full px-3 py-1.5 text-mute hover:bg-tint" @click="close(true)">{{ t('common.cancel') }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
