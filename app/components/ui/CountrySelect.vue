<script setup lang="ts">
import { Check, ChevronsUpDown, Globe, Search } from 'lucide-vue-next'
/** A searchable country picker (same popover/bottom-sheet behaviour as AppSelect). The value is the ISO code.
 *  With `supported`, it offers only the countries LykPass is open in, read from the API (see useCountries). */
const model = defineModel<string>({ required: true })
const props = defineProps<{ label: string; error?: string; placeholder?: string; supported?: boolean; disabled?: boolean }>()
const { t, locale } = useI18n()
const uid = useId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ matchTrigger: true, minWidth: 260, estHeight: 360 })
const everywhere = computed(() => countryOptions(locale.value))
const api = useCountries()
// Started as soon as the field is on screen, so the list is usually there before it is opened.
onMounted(() => { if (props.supported) api.load() })
const pending = computed(() => !!props.supported && api.loading.value)
const failed = computed(() => !!props.supported && api.failed.value)
// Names come from Intl, in the reader's language; the API decides which countries are offered.
// A country saved earlier stays in the list even if it is no longer offered, so the field never shows a blank.
const all = computed(() => {
  if (!props.supported) return everywhere.value
  const open = new Set((api.countries.value ?? []).map((c) => c.code))
  return everywhere.value.filter((c) => open.has(c.code) || c.code === model.value)
})
const q = ref('')
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
// Names that start with what was typed come first: "gha" should offer Ghana before Afghanistan.
const list = computed(() => {
  const n = fold(q.value.trim())
  if (!n) return all.value
  const hits = all.value.filter((c) => fold(c.name).includes(n) || c.code.toLowerCase() === n)
  return [...hits.filter((c) => fold(c.name).startsWith(n)), ...hits.filter((c) => !fold(c.name).startsWith(n))]
})
const current = computed(() => everywhere.value.find((c) => c.code === model.value))
const active = ref(0)
const search = ref<HTMLInputElement | null>(null)
const reveal = () => nextTick(() => panel.value?.querySelector<HTMLElement>('[data-active=true]')?.scrollIntoView({ block: 'nearest' }))
watch(open, (v) => { if (!v) return; if (props.supported) api.load(); q.value = ''; active.value = Math.max(0, all.value.findIndex((c) => c.code === model.value)); nextTick(() => { search.value?.focus({ preventScroll: true }); reveal() }) })
watch(q, () => { active.value = 0 })
const choose = (code: string) => { model.value = code; close(true) }
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(list.value.length - 1, active.value + 1); reveal() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1); reveal() }
  else if (e.key === 'Enter') { e.preventDefault(); const c = list.value[active.value]; if (c) choose(c.code) }
  else if (e.key === 'Tab') close()
}
const openKey = (e: KeyboardEvent) => { if (!open.value && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); toggle() } }
</script>

<template>
  <div>
    <!-- The `hint` slot takes a UiHint: beside the label, never in it. -->
    <div class="flex min-w-0 items-center gap-1.5"><label :id="`${uid}-l`" :for="`${uid}-b`" class="text-sm font-medium">{{ label }}</label><slot name="hint" /></div>
    <button :id="`${uid}-b`" ref="trigger" type="button" :disabled="props.disabled" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="`${uid}-list`" :aria-invalid="props.error ? 'true' : undefined" :aria-describedby="props.error ? `${uid}-e` : undefined"
      class="group mt-1.5 flex w-full items-center justify-between gap-3 rounded-ctl border bg-surface px-3.5 py-3 text-left field-draw focus-visible:outline-none disabled:opacity-60"
      :class="open ? 'is-drawn bg-tint' : props.error ? 'border-bad' : 'border-line hover:border-mute/40'" @click="toggle" @keydown="openKey">
      <span class="flex min-w-0 items-center gap-3">
        <UiFlag v-if="current" :country="current.code" class="!h-[18px] !w-6" /><Globe v-else class="h-[1.125rem] w-[1.125rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
        <span class="truncate" :class="current ? '' : 'text-mute/70'">{{ current?.name ?? placeholder ?? t('ui.select.placeholder') }}</span>
      </span>
      <ChevronsUpDown class="h-4 w-4 shrink-0 text-mute transition-colors group-hover:text-ink" aria-hidden />
    </button>
    <p v-if="props.error" :id="`${uid}-e`" class="mt-1.5 text-sm text-bad" role="alert">{{ props.error }}</p>
    <Teleport to="body">
      <Transition name="pop">
        <!-- z-[125]: above the dialogs this field sits in (New organizer is z-[120]), below confirm/idle prompts. -->
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" class="pop-panel pointer-events-auto flex flex-col overflow-hidden border border-line bg-surface/95 shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 h-[70dvh] rounded-t-panel' : 'rounded-card'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="mx-auto mb-1 mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line" aria-hidden="true" />
            <div class="relative shrink-0 border-b border-line p-1.5">
              <Search class="pointer-events-none absolute left-4.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
              <input ref="search" v-model="q" type="text" role="combobox" aria-autocomplete="list" aria-expanded="true" :aria-controls="`${uid}-list`" :aria-activedescendant="list[active] ? `${uid}-${list[active]!.code}` : undefined" :aria-label="t('auth.country.search')" :placeholder="t('auth.country.search')"
                autocomplete="off" :spellcheck="false" enterkeyhint="search" autocapitalize="off" class="field-bare w-full rounded-ctl bg-transparent py-2.5 pl-10 pr-3 text-base placeholder:text-mute/70 sm:text-[0.95rem]" @keydown="onKey">
            </div>
            <ul :id="`${uid}-list`" role="listbox" :aria-labelledby="`${uid}-l`" class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 max-sm:pb-[max(0.375rem,env(safe-area-inset-bottom))]">
              <li v-for="(c, i) in list" :id="`${uid}-${c.code}`" :key="c.code" role="option" :aria-selected="c.code === model" :data-active="i === active"
                class="flex min-h-11 cursor-pointer items-center gap-3 rounded-ctl px-3 py-2 text-[0.95rem] active:bg-tint" :class="[i === active ? 'bg-tint' : '', c.code === model ? 'font-medium' : '']" @mouseenter="active = i" @click="choose(c.code)">
                <UiFlag :country="c.code" /><span class="min-w-0 flex-1 truncate">{{ c.name }}</span><Check v-if="c.code === model" class="h-4 w-4 shrink-0 text-brand-ink" :stroke-width="1.5" aria-hidden />
              </li>
              <li v-if="pending" class="px-3 py-6 text-center text-sm text-mute" role="presentation" aria-live="polite">{{ t('common.loading') }}</li>
              <li v-else-if="failed" class="px-3 py-6 text-center text-sm text-mute" role="presentation">
                <p role="alert">{{ t('auth.country.failed') }}</p>
                <button type="button" class="mt-3 inline-flex min-h-11 items-center rounded-ctl border border-ink/25 px-4 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-tint" @click="api.load(true)">{{ t('auth.country.retry') }}</button>
              </li>
              <li v-else-if="!list.length" class="px-3 py-6 text-center text-sm text-mute" role="presentation">{{ t('auth.country.none') }}</li>
            </ul>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
