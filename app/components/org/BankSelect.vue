<script setup lang="ts">
import { Check, ChevronsUpDown, Landmark, LoaderCircle, Search, X } from 'lucide-vue-next'
import type { ApiBank, PayoutMethod } from '~/utils/api'

/**
 * A searchable bank picker with each bank's logo. A popover on larger screens; on phones a full-screen
 * list with the search at the top, so the keyboard never covers it. What is typed is searched by the API, best match
 * first ("trust" finds GTBank). The value is the bank code.
 */
const model = defineModel<string>({ required: true })
const props = defineProps<{ banks: ApiBank[]; label: string; placeholder?: string; country?: string; method?: PayoutMethod }>()
const { t } = useI18n()
const uid = useId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ matchTrigger: true, minWidth: 280, estHeight: 380 })
const payouts = usePayouts()
const finder = useApiSearch<ApiBank>((words) => payouts.banks(props.country ?? 'NG', props.method, words))
const { q, searching, failed } = finder
const list = computed(() => (failed.value ? [] : finder.results.value ?? props.banks))
const current = computed(() => props.banks.find((b) => b.code === model.value))
const active = ref(0)
const search = ref<HTMLInputElement | null>(null)
const reveal = () => nextTick(() => panel.value?.querySelector<HTMLElement>('[data-active=true]')?.scrollIntoView({ block: 'nearest' }))
watch(open, (v) => {
  if (!v) return
  q.value = ''
  active.value = Math.max(0, props.banks.findIndex((b) => b.code === model.value))
  // On a phone the keyboard would cover half the list straight away: let them scroll first, search if they want.
  nextTick(() => { if (!sheet.value) search.value?.focus({ preventScroll: true }); reveal() })
})
watch([q, finder.results], () => { active.value = 0 })
const choose = (code: string) => { model.value = code; close(true) }
// Enter right after typing waits for the answer, so it never takes a bank from the list before it.
const take = async () => { if (!(await finder.settle()) || !open.value) return; const b = list.value[active.value]; if (b) choose(b.code) }
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(list.value.length - 1, active.value + 1); reveal() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1); reveal() }
  else if (e.key === 'Enter') { e.preventDefault(); void take() }
  else if (e.key === 'Tab') close()
}
const openKey = (e: KeyboardEvent) => { if (!open.value && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); toggle() } }
</script>

<template>
  <div>
    <label :id="`${uid}-l`" :for="`${uid}-b`" class="text-sm font-medium">{{ label }}</label>
    <button :id="`${uid}-b`" ref="trigger" type="button" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="`${uid}-list`"
      class="group mt-1.5 flex min-h-[3.25rem] w-full items-center justify-between gap-3 rounded-ctl border bg-surface px-3 py-2 text-left field-draw focus-visible:outline-none"
      :class="open ? 'is-drawn bg-tint' : 'border-line hover:border-mute/40'" @click="toggle" @keydown="openKey">
      <span class="flex min-w-0 items-center gap-3">
        <OrgBankLogo v-if="current" :name="current.name" :code="current.code" :country="country" size="md" /><span v-else class="grid h-9 w-9 shrink-0 place-items-center rounded-[0.6rem] bg-tint"><Landmark class="h-[1.125rem] w-[1.125rem] text-mute" :stroke-width="1.5" aria-hidden /></span>
        <span class="truncate text-base" :class="current ? 'font-medium' : 'text-mute/70'">{{ current?.name ?? placeholder ?? t('ui.select.placeholder') }}</span>
      </span>
      <ChevronsUpDown class="h-4 w-4 shrink-0 text-mute transition-colors group-hover:text-ink" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition :name="sheet ? 'sheet-up' : 'pop'">
        <!-- z-[125]: above the dialog this field sits in, below confirm/idle prompts. -->
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div ref="panel" class="pointer-events-auto flex flex-col overflow-hidden"
            :class="sheet ? 'absolute inset-0 bg-surface pt-[env(safe-area-inset-top)]' : 'pop-panel rounded-card border border-line bg-surface/95 shadow-lift backdrop-blur-2xl'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="flex shrink-0 items-center justify-between gap-3 px-4 pb-1 pt-3">
              <p class="font-display text-xl font-semibold">{{ label }}</p>
              <button type="button" class="grid h-11 w-11 place-items-center rounded-full bg-tint text-ink" :aria-label="t('common.close')" @click="close(true)"><X class="h-5 w-5" aria-hidden /></button>
            </div>
            <div class="relative shrink-0" :class="sheet ? 'px-4 pb-3 pt-2' : 'border-b border-line p-1.5'">
              <LoaderCircle v-if="searching" class="pointer-events-none absolute top-1/2 h-4 w-4 animate-spin text-mute" :class="sheet ? 'left-7 -mt-2.5' : 'left-4.5 -mt-2'" aria-hidden />
              <Search v-else class="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-mute" :class="sheet ? 'left-7 -mt-0.5' : 'left-4.5'" aria-hidden />
              <input ref="search" v-model="q" type="search" role="combobox" aria-autocomplete="list" aria-expanded="true" :aria-controls="`${uid}-list`" :aria-activedescendant="list[active] ? `${uid}-${list[active]!.code}` : undefined" :aria-label="t('org.payouts.bank.search')" :placeholder="t('org.payouts.bank.search')"
                autocomplete="off" enterkeyhint="search" maxlength="100" :spellcheck="false" class="field-bare w-full rounded-ctl py-2.5 pl-10 pr-3 text-base placeholder:text-mute/70" :class="sheet ? 'bg-tint' : 'bg-transparent'" @keydown="onKey">
            </div>
            <ul :id="`${uid}-list`" role="listbox" :aria-labelledby="`${uid}-l`" :aria-busy="searching || undefined" class="min-h-0 flex-1 overflow-y-auto overscroll-contain transition-opacity duration-200" :class="[searching ? 'opacity-60' : '', sheet ? 'px-2 pb-[max(1rem,env(safe-area-inset-bottom))]' : 'max-h-80 p-1.5']">
              <li v-for="(b, i) in list" :id="`${uid}-${b.code}`" :key="b.code" role="option" :aria-selected="b.code === model" :data-active="i === active"
                class="flex cursor-pointer items-center gap-3 rounded-ctl px-3 text-[0.95rem]" :class="[sheet ? 'min-h-14 py-2' : 'min-h-12 py-1.5', (i === active && !sheet) || b.code === model ? 'bg-tint' : 'active:bg-tint', b.code === model ? 'font-semibold' : '']" @mouseenter="active = i" @click="choose(b.code)">
                <OrgBankLogo :name="b.name" :code="b.code" :country="country" :size="sheet ? 'md' : 'sm'" /><span class="min-w-0 flex-1 truncate">{{ b.name }}</span><Check v-if="b.code === model" class="h-5 w-5 shrink-0 text-brand-ink" :stroke-width="2" aria-hidden />
              </li>
              <li v-if="failed" class="px-3 py-10 text-center text-sm text-mute" role="presentation">{{ t('auth.err.network') }} <button type="button" class="font-semibold text-brand-ink" @click="finder.ask">{{ t('common.retry') }}</button></li>
              <li v-else-if="!list.length" class="px-3 py-10 text-center text-sm text-mute" role="presentation">{{ t('org.payouts.bank.none') }}</li>
            </ul>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.sheet-up-enter-active, .sheet-up-leave-active { transition: transform .32s cubic-bezier(.32, .72, 0, 1), opacity .2s ease; }
.sheet-up-enter-from, .sheet-up-leave-to { transform: translateY(100%); opacity: .6; }
@media (prefers-reduced-motion: reduce) {
  .sheet-up-enter-active, .sheet-up-leave-active { transition: opacity .15s ease; }
  .sheet-up-enter-from, .sheet-up-leave-to { transform: none; opacity: 0; }
}
</style>
