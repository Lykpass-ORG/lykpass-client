<script setup lang="ts">
import { CalendarDays, CalendarPlus, CornerDownLeft, ListPlus, LoaderCircle, Megaphone, Radio, Search, Users, LayoutDashboard, TicketPercent } from 'lucide-vue-next'
import type { Component } from 'vue'
import type { LykEvent } from '~/types'

/** Jump to a page, an action or one of the organizer's events (found by the API as you type), or ask Boris. */
const open = defineModel<boolean>({ required: true })
const props = defineProps<{ role?: OrgRole }>()
const { t } = useI18n()
const orgPath = useOrgPath()
const router = useRouter()
const borisOpen = useBorisOpen()
const pending = useBorisPending()
// Events are searched by the API (title, summary, venue, city, tags), the few best; pages and actions are the app's own menu.
const store = useMyEvents()
const finder = useApiSearch<LykEvent>(async (words) => (await store.readPage({ q: words, limit: 6, status: props.role === 'door' ? PICKABLE : undefined })).items, { min: 2 })
const { q, searching } = finder
const active = ref(0)
const panel = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
useFocusTrap(panel, open)
interface Item { id: string; label: string; hint?: string; icon: Component; group: string; run: () => void }
const go = (to: string) => () => { router.push(orgPath(to)) }
// Labels, hints and groups are i18n keys, translated when the list is built (inside `items`), so a language switch re-renders them.
const base: Item[] = [
  { id: 'p-dash', label: 'org.nav.dashboard', icon: LayoutDashboard, group: 'org.palette.pages', run: go('/organizer') },
  { id: 'p-evs', label: 'org.nav.myEvents', icon: CalendarDays, group: 'org.palette.pages', run: go('/organizer/events') },
  { id: 'p-att', label: 'org.nav.attendees', icon: Users, group: 'org.palette.pages', run: go('/organizer/attendees') },
  { id: 'p-cpn', label: 'coupons.title', icon: TicketPercent, group: 'org.palette.pages', run: go('/organizer/coupons') },
  { id: 'p-mkt', label: 'org.nav.marketing', icon: Megaphone, group: 'org.palette.pages', run: go('/organizer/marketing') },
  { id: 'p-str', label: 'org.nav.stream', icon: Radio, group: 'org.palette.pages', run: go('/organizer/stream') },
  { id: 'a-new', label: 'org.palette.createEvent', hint: 'org.palette.createEventHint', icon: CalendarPlus, group: 'org.palette.actions', run: go('/organizer/new') },
  { id: 'a-gl', label: 'org.palette.addGuest', hint: 'org.palette.addGuestHint', icon: ListPlus, group: 'org.palette.actions', run: go('/organizer/attendees?tab=guestlist') },
  { id: 'a-camp', label: 'org.palette.draftCampaign', hint: 'org.palette.draftCampaignHint', icon: Megaphone, group: 'org.palette.actions', run: go('/organizer/marketing') },
]
const doorOk = new Set(['p-att'])
const items = computed<Item[]>(() => {
  const s = q.value.trim().toLowerCase()
  const src = (props.role === 'door' ? base.filter((i) => doorOk.has(i.id)) : base).map((i) => ({ ...i, label: t(i.label), hint: i.hint && t(i.hint), group: t(i.group) }))
  const hits = src.filter((i) => !s || i.label.toLowerCase().includes(s) || i.hint?.toLowerCase().includes(s))
  const door = props.role === 'door'
  for (const e of finder.results.value ?? []) hits.push({ id: `e-${e.id}`, label: e.title, hint: [fmtDate(e.startsAt, { day: 'numeric', month: 'short', year: 'numeric' }), placeLabel(e)].filter(Boolean).join(' · '), icon: CalendarDays, group: t('org.nav.myEvents'), run: go(door ? `/organizer/attendees?event=${e.slug}` : `/organizer/events/${e.slug}`) })
  if (s.length >= 2) if (props.role !== 'door') hits.push({ id: 'ask', label: t('org.palette.ask', { q: q.value.trim() }), hint: t('org.palette.askHint'), icon: Search, group: 'Boris', run: () => { pending.value = q.value.trim(); borisOpen.value = true } })
  return hits
})
// New words start at the top; when only the events came in, the highlighted line stays the highlighted one.
watch(items, (now, was) => { const id = active.value ? was[active.value]?.id : undefined; active.value = Math.max(0, now.findIndex((i) => i.id === id)) })
watch(q, () => { active.value = 0 })
watch(open, (v) => { if (v) { q.value = ''; active.value = 0 } })
const choose = (i: Item | undefined) => { if (!i) return; open.value = false; i.run() }
// Enter right after typing waits for the events, so it never runs what was on top a moment before they came.
const enter = async () => {
  const picked = active.value ? items.value[active.value] : undefined
  if (!picked && searching.value) { await finder.settle(); if (!open.value || searching.value) return }
  choose(picked ?? items.value[active.value])
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(items.value.length - 1, active.value + 1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1) }
  else if (e.key === 'Enter') { e.preventDefault(); void enter() }
  else if (e.key === 'Escape') { e.stopPropagation(); open.value = false }
  nextTick(() => panel.value?.querySelector('[data-on=true]')?.scrollIntoView({ block: 'nearest' }))
}
const groups = computed(() => { const m = new Map<string, { item: Item; i: number }[]>(); items.value.forEach((item, i) => m.set(item.group, [...(m.get(item.group) ?? []), { item, i }])); return [...m.entries()] })
</script>

<template>
  <Teleport to="body">
    <Transition name="pop">
      <div v-if="open" class="fixed inset-0 z-[100] flex items-start justify-center px-3 pt-3 sm:px-4 sm:pt-[12vh]" role="dialog" aria-modal="true" :aria-label="t('org.palette.label')">
        <div class="absolute inset-0 bg-night/40 backdrop-blur-[2px]" aria-hidden="true" @click="open = false" />
        <div ref="panel" class="pop-panel relative w-full max-w-xl overflow-hidden rounded-panel border border-sep bg-surface/95 shadow-lift backdrop-blur-2xl" @keydown="onKey">
          <div class="flex items-center gap-3 border-b border-sep px-4"><LoaderCircle v-if="searching" class="h-5 w-5 shrink-0 animate-spin text-mute" aria-hidden /><Search v-else class="h-5 w-5 shrink-0 text-mute" aria-hidden /><label for="cp-in" class="sr-only">{{ t('org.palette.inputLabel') }}</label><input id="cp-in" ref="input" v-model="q" data-autofocus type="text" autocomplete="off" autocapitalize="off" enterkeyhint="go" :placeholder="t('org.palette.placeholder')" class="field-bare w-full min-w-0 bg-transparent py-4 text-base" /><button type="button" class="relative shrink-0 before:absolute before:-inset-3 before:content-['']" :aria-label="t('common.close')" @click="open = false"><kbd class="rounded-md bg-tint px-1.5 py-0.5 text-[0.7rem] font-semibold text-mute">{{ t('org.palette.esc') }}</kbd></button></div>
          <div class="max-h-[44dvh] overflow-y-auto overscroll-contain p-2 sm:max-h-[50vh]" role="listbox">
            <p v-if="!items.length && !searching" class="px-3 py-8 text-center text-sm text-mute">{{ t('org.palette.empty') }}</p>
            <div v-for="[g, list] in groups" :key="g" class="pb-1">
              <p class="px-3 pb-1 pt-2 text-xs font-semibold text-mute">{{ g }}</p>
              <button v-for="{ item, i } in list" :key="item.id" type="button" role="option" :aria-selected="i === active" :data-on="i === active" class="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors" :class="i === active ? 'bg-pick text-on-pick' : 'hover:bg-tint'" @mouseenter="active = i" @click="choose(item)">
                <component :is="item.icon" class="h-[1.1rem] w-[1.1rem] shrink-0" :class="i === active ? '' : 'text-mute'" aria-hidden /><span class="min-w-0 flex-1"><span class="block truncate text-[0.95rem] font-medium">{{ item.label }}</span><span v-if="item.hint" class="block truncate text-xs" :class="i === active ? 'text-on-brand/70' : 'text-mute'">{{ item.hint }}</span></span><CornerDownLeft v-if="i === active" class="h-4 w-4 shrink-0 opacity-70" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
