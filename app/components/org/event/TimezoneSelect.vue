<script setup lang="ts">
import { Check, ChevronsUpDown, Globe, Search } from 'lucide-vue-next'
/** A searchable time zone picker (same popover / bottom sheet as the other selects). The value is an IANA name. */
const model = defineModel<string>({ required: true })
const props = defineProps<{ id: string; label: string; /** Offsets are shown as they will be on this date ("YYYY-MM-DD"), so daylight saving is right. */ date?: string; disabled?: boolean; /** An explanation behind a hint button beside the label. */ tip?: string; /** Only these to choose from: the zones of the country the event is in. */ zones?: string[] }>()
const { t } = useI18n()
const uid = useId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ matchTrigger: true, minWidth: 280, estHeight: 380 })
const at = computed(() => (props.date ? zonedToUtc(props.date, '12:00', 'UTC') ?? new Date() : new Date()))
const pretty = (zone: string) => zone.replace(/_/g, ' ').replace(/\//g, ' / ')
const row = (zone: string) => {
  const short = zoneLabel(zone, at.value)
  return { zone, name: pretty(zone), short: short.startsWith('GMT') ? '' : short, offset: gmtLabel(zone, at.value) }
}
// Several hundred zones, each needing its own formatter: only worked out once the list is opened.
const all = computed(() => {
  const zones = props.zones?.length ? props.zones : timeZones()
  return (zones.includes(model.value) ? zones : [model.value, ...zones]).map(row)
})
const q = ref('')
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const list = computed(() => {
  const n = fold(q.value.trim())
  if (!n) return all.value
  // The city is what people type ("lagos", "new york"); the offset works too ("+01", "gmt+1").
  const hits = all.value.filter((z) => fold(z.name).includes(n) || fold(z.zone).includes(n) || z.short.toLowerCase() === n || z.offset.toLowerCase().includes(n.replace(/([+-])0/, '$1').replace(':00', '')))
  const city = (z: { name: string }) => fold(z.name.split(' / ').pop() ?? '')
  return [...hits.filter((z) => city(z).startsWith(n)), ...hits.filter((z) => !city(z).startsWith(n))]
})
const current = computed(() => row(model.value))
const mine = browserTimeZone()
const active = ref(0)
const search = ref<HTMLInputElement | null>(null)
const reveal = () => nextTick(() => panel.value?.querySelector<HTMLElement>('[data-active=true]')?.scrollIntoView({ block: 'nearest' }))
watch(open, (v) => { if (!v) return; q.value = ''; active.value = Math.max(0, all.value.findIndex((z) => z.zone === model.value)); nextTick(() => { search.value?.focus({ preventScroll: true }); reveal() }) })
watch(q, () => { active.value = 0 })
const choose = (zone: string) => { model.value = zone; close(true) }
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(list.value.length - 1, active.value + 1); reveal() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1); reveal() }
  else if (e.key === 'Enter') { e.preventDefault(); const z = list.value[active.value]; if (z) choose(z.zone) }
  else if (e.key === 'Tab') close()
}
const openKey = (e: KeyboardEvent) => { if (!open.value && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); toggle() } }
</script>

<template>
  <div class="min-w-0">
    <div class="flex min-w-0 items-center gap-1.5"><label :id="`${uid}-l`" :for="id" class="text-sm font-medium">{{ label }}</label><UiHint v-if="tip" :text="tip" :label="label" /></div>
    <button :id="id" ref="trigger" type="button" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="`${uid}-list`" :disabled="props.disabled"
      class="group mt-1.5 flex w-full min-w-0 items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 text-left field-draw hover:border-mute/40 focus-visible:outline-none disabled:opacity-60"
      :class="open ? 'is-drawn bg-tint' : ''" @click="toggle" @keydown="openKey">
      <span class="flex min-w-0 items-center gap-2.5"><Globe class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="truncate">{{ current.name }}</span><span class="tabular shrink-0 text-sm text-mute">{{ [current.short, current.offset].filter(Boolean).join(', ') }}</span></span>
      <ChevronsUpDown class="h-4 w-4 shrink-0 text-mute transition-colors group-hover:text-ink" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" class="pop-panel pointer-events-auto flex flex-col overflow-hidden border border-line bg-surface/95 shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 h-[70dvh] rounded-t-panel' : 'rounded-card'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="mx-auto mb-1 mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line" aria-hidden="true" />
            <div class="relative shrink-0 border-b border-line p-1.5">
              <Search class="pointer-events-none absolute left-4.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
              <input ref="search" v-model="q" type="text" role="combobox" aria-autocomplete="list" aria-expanded="true" :aria-controls="`${uid}-list`" :aria-activedescendant="list[active] ? `${uid}-${active}` : undefined" :aria-label="t('orgEvents.form.zoneSearch')" :placeholder="t('orgEvents.form.zoneSearch')"
                autocomplete="off" autocapitalize="off" enterkeyhint="search" :spellcheck="false" class="field-bare w-full rounded-ctl bg-transparent py-2.5 pl-10 pr-3 text-base placeholder:text-mute/70 sm:text-[0.95rem]" @keydown="onKey">
            </div>
            <ul :id="`${uid}-list`" role="listbox" :aria-labelledby="`${uid}-l`" class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5" :class="sheet ? 'pb-[max(0.375rem,env(safe-area-inset-bottom))]' : ''">
              <li v-for="(z, i) in list" :id="`${uid}-${i}`" :key="z.zone" role="option" :aria-selected="z.zone === model" :data-active="i === active"
                class="flex min-h-11 cursor-pointer items-center gap-3 rounded-ctl px-3 py-2 text-[0.95rem]" :class="[i === active ? 'bg-tint' : 'active:bg-tint', z.zone === model ? 'font-medium' : '']" @mouseenter="active = i" @click="choose(z.zone)">
                <span class="min-w-0 flex-1"><span class="block truncate">{{ z.name }}</span><span v-if="z.zone === mine" class="block truncate text-xs font-normal text-mute">{{ t('orgEvents.form.zoneYours') }}</span></span>
                <span class="tabular shrink-0 text-sm text-mute">{{ [z.short, z.offset].filter(Boolean).join(', ') }}</span><Check v-if="z.zone === model" class="h-4 w-4 shrink-0 text-brand-ink" :stroke-width="1.5" aria-hidden />
              </li>
              <li v-if="!list.length" class="px-3 py-6 text-center text-sm text-mute" role="presentation">{{ t('orgEvents.form.zoneNone') }}</li>
            </ul>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
