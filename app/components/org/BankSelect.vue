<script setup lang="ts">
import { Check, ChevronsUpDown, Landmark, Search } from 'lucide-vue-next'
import type { ApiBank } from '~/utils/api'

/** A searchable bank picker with each bank's logo (same popover/bottom-sheet behaviour as CountrySelect). The value is the bank code. */
const model = defineModel<string>({ required: true })
const props = defineProps<{ banks: ApiBank[]; label: string; placeholder?: string }>()
const { t } = useI18n()
const uid = useId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ matchTrigger: true, minWidth: 260, estHeight: 360 })
const q = ref('')
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
// Names that start with what was typed come first: "acc" offers Access Bank before Jaiz Account.
const list = computed(() => {
  const n = fold(q.value.trim())
  if (!n) return props.banks
  const hits = props.banks.filter((b) => fold(b.name).includes(n) || b.code === n)
  return [...hits.filter((b) => fold(b.name).startsWith(n)), ...hits.filter((b) => !fold(b.name).startsWith(n))]
})
const current = computed(() => props.banks.find((b) => b.code === model.value))
const active = ref(0)
const search = ref<HTMLInputElement | null>(null)
const reveal = () => nextTick(() => panel.value?.querySelector<HTMLElement>('[data-active=true]')?.scrollIntoView({ block: 'nearest' }))
watch(open, (v) => { if (!v) return; q.value = ''; active.value = Math.max(0, props.banks.findIndex((b) => b.code === model.value)); nextTick(() => { search.value?.focus({ preventScroll: true }); reveal() }) })
watch(q, () => { active.value = 0 })
const choose = (code: string) => { model.value = code; close(true) }
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(list.value.length - 1, active.value + 1); reveal() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1); reveal() }
  else if (e.key === 'Enter') { e.preventDefault(); const b = list.value[active.value]; if (b) choose(b.code) }
  else if (e.key === 'Tab') close()
}
const openKey = (e: KeyboardEvent) => { if (!open.value && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); toggle() } }
</script>

<template>
  <div>
    <label :id="`${uid}-l`" :for="`${uid}-b`" class="text-sm font-medium">{{ label }}</label>
    <button :id="`${uid}-b`" ref="trigger" type="button" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="`${uid}-list`"
      class="group mt-1.5 flex w-full items-center justify-between gap-3 rounded-ctl border bg-surface px-3.5 py-2.5 text-left field-draw focus-visible:outline-none"
      :class="open ? 'is-drawn bg-tint' : 'border-line hover:border-mute/40'" @click="toggle" @keydown="openKey">
      <span class="flex min-w-0 items-center gap-3">
        <OrgBankLogo v-if="current" :name="current.name" :logo="current.logo_url" /><span v-else class="grid h-7 w-7 shrink-0 place-items-center"><Landmark class="h-[1.125rem] w-[1.125rem] text-mute" :stroke-width="1.5" aria-hidden /></span>
        <span class="truncate" :class="current ? '' : 'text-mute/70'">{{ current?.name ?? placeholder ?? t('ui.select.placeholder') }}</span>
      </span>
      <ChevronsUpDown class="h-4 w-4 shrink-0 text-mute transition-colors group-hover:text-ink" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <!-- z-[125]: above the dialog this field sits in, below confirm/idle prompts. -->
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" class="pop-panel pointer-events-auto flex flex-col overflow-hidden border border-line bg-surface/95 shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 h-[70vh] rounded-t-panel' : 'rounded-card'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="mx-auto mb-1 mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line" aria-hidden="true" />
            <div class="relative shrink-0 border-b border-line p-1.5">
              <Search class="pointer-events-none absolute left-4.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
              <input ref="search" v-model="q" type="text" role="combobox" aria-autocomplete="list" aria-expanded="true" :aria-controls="`${uid}-list`" :aria-activedescendant="list[active] ? `${uid}-${list[active]!.code}` : undefined" :aria-label="t('org.payouts.bank.search')" :placeholder="t('org.payouts.bank.search')"
                autocomplete="off" :spellcheck="false" class="field-bare w-full rounded-ctl bg-transparent py-2.5 pl-10 pr-3 text-[0.95rem] placeholder:text-mute/70" @keydown="onKey">
            </div>
            <ul :id="`${uid}-list`" role="listbox" :aria-labelledby="`${uid}-l`" class="min-h-0 max-h-80 flex-1 overflow-y-auto p-1.5">
              <li v-for="(b, i) in list" :id="`${uid}-${b.code}`" :key="b.code" role="option" :aria-selected="b.code === model" :data-active="i === active"
                class="flex min-h-11 cursor-pointer items-center gap-3 rounded-ctl px-3 py-2 text-[0.95rem]" :class="[i === active ? 'bg-tint' : '', b.code === model ? 'font-medium' : '']" @mouseenter="active = i" @click="choose(b.code)">
                <OrgBankLogo :name="b.name" :logo="b.logo_url" /><span class="min-w-0 flex-1 truncate">{{ b.name }}</span><Check v-if="b.code === model" class="h-4 w-4 shrink-0 text-brand-ink" :stroke-width="1.5" aria-hidden />
              </li>
              <li v-if="!list.length" class="px-3 py-6 text-center text-sm text-mute" role="presentation">{{ t('org.payouts.bank.none') }}</li>
            </ul>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
