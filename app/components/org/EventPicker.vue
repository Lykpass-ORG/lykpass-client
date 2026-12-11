<script setup lang="ts">
import { CalendarSearch, Check, ChevronsUpDown, LoaderCircle, Search, X } from 'lucide-vue-next'
import type { LykEvent } from '~/types'

/**
 * A searchable event picker for organizer pages. Shows each event with its cover, when and where it
 * is, and how many tickets it sold, grouped into happening now, upcoming (soonest first) and past
 * (latest first). Everything comes from the API: what is still to come is read first, then what is
 * over, 20 at a time as the list scrolls; a search is the API's (title, summary, venue, city, tags,
 * every word typed having to match), read again a moment after the typing stops. A popover on larger
 * screens; on phones a full-screen list with the search at the top. The value is the event's slug;
 * `pick` also hands over the event, and `selected` is the one shown on the button.
 */
const model = defineModel<string>({ required: true })
const props = defineProps<{ selected?: LykEvent; online?: boolean; label: string; id?: string }>()
const emit = defineEmits<{ pick: [event: LykEvent] }>()
const { t } = useI18n()
const uid = useId()
const store = useMyEvents()
const orgId = useCurrentOrganizerId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ matchTrigger: true, minWidth: 340, estHeight: 440 })

type Phase = 'now' | 'upcoming' | 'past'
const phaseOf = (e: LykEvent, now: number): Phase => {
  if (isOver(e)) return 'past'
  return e.status === 'live' || new Date(e.startsAt).getTime() <= now ? 'now' : 'upcoming'
}
const when = (e: LykEvent) => fmtDate(e.startsAt, { weekday: 'short', day: 'numeric', month: 'short', year: new Date(e.startsAt).getFullYear() === new Date().getFullYear() ? undefined : 'numeric', hour: '2-digit', minute: '2-digit' }, e.timezone)
const where = (e: LykEvent) => placeLabel(e)

/* ---- reading from the API: what is still to come, then what is over, a page at a time ---- */
const PAGE = 20
interface Source { when: 'UPCOMING' | 'PAST'; items: LykEvent[]; next: string | null; done: boolean }
const sources = ref<Source[]>([])
const reading = ref(false)
const failed = ref(false)
let generation = 0
/** The words the list shown was read for. */
let asked = ''
const listEl = ref<HTMLElement | null>(null)
const more = async () => {
  const src = sources.value.find((x) => !x.done)
  if (reading.value || failed.value || !src) return
  const mine = generation
  reading.value = true
  try {
    const res = await store.readPage({ status: PICKABLE, online: props.online, q: q.value.trim(), when: src.when, limit: PAGE }, src.next)
    if (mine !== generation) return
    src.items.push(...res.items)
    src.next = res.next
    src.done = !res.next
  } catch {
    if (mine === generation) failed.value = true
  } finally {
    if (mine === generation) reading.value = false
  }
  if (mine === generation) nextTick(fill)
}
/** Read on while the end of the list is in sight (or the list is too short to scroll). */
const fill = () => {
  const el = listEl.value
  if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 200) void more()
}
const start = () => {
  generation++
  asked = q.value.trim()
  reading.value = false
  failed.value = false
  sources.value = [{ when: 'UPCOMING', items: [], next: null, done: false }, { when: 'PAST', items: [], next: null, done: false }]
  void more()
}
const retry = () => { failed.value = false; void more() }
const done = computed(() => sources.value.every((x) => x.done))

/** How many events there are (on the button) and how many a search found (read out), from the API's counts. */
const total = ref<number | null>(null)
const found = ref<number | null>(null)
const countOf = async (q: string) => { const c = await store.counts({ q, online: props.online }); return c.all - c.drafts }
watch(orgId, (id) => { total.value = null; if (id) countOf('').then((n) => { total.value = n }, () => {}) }, { immediate: true })

const q = ref('')
let typing: ReturnType<typeof setTimeout> | undefined
watch(q, (v) => {
  clearTimeout(typing)
  found.value = null
  typing = setTimeout(() => {
    if (!open.value || v.trim() === asked) return
    start()
    active.value = 0
    listEl.value?.scrollTo({ top: 0 })
    const words = v.trim()
    if (words) countOf(words).then((n) => { if (q.value.trim() === words) found.value = n }, () => {})
  }, 250)
})
onBeforeUnmount(() => clearTimeout(typing))

const groups = computed(() => {
  const now = Date.now()
  const coming = sources.value[0]?.items ?? []
  const over = sources.value[1]?.items ?? []
  return [
    { phase: 'now' as Phase, items: coming.filter((e) => phaseOf(e, now) === 'now') },
    { phase: 'upcoming' as Phase, items: coming.filter((e) => phaseOf(e, now) === 'upcoming') },
    { phase: 'past' as Phase, items: [...coming.filter((e) => phaseOf(e, now) === 'past'), ...over] },
  ].filter((g) => g.items.length)
})
const flat = computed(() => groups.value.flatMap((g) => g.items))
const count = computed(() => flat.value.length)

const current = computed(() => props.selected)
const currentPhase = computed(() => (current.value ? phaseOf(current.value, Date.now()) : null))

/** The title cut around the first place the search matched, for marking it. */
const parts = (title: string) => {
  const n = q.value.trim().toLowerCase()
  const at = n ? title.toLowerCase().indexOf(n) : -1
  return at < 0 ? [{ text: title, hit: false }] : [{ text: title.slice(0, at), hit: false }, { text: title.slice(at, at + n.length), hit: true }, { text: title.slice(at + n.length), hit: false }].filter((p) => p.text)
}

const active = ref(0)
const search = ref<HTMLInputElement | null>(null)
const reveal = () => nextTick(() => panel.value?.querySelector<HTMLElement>('[data-active=true]')?.scrollIntoView({ block: 'nearest' }))
watch(open, (v) => {
  if (!v) return
  clearTimeout(typing)
  q.value = ''
  start()
  active.value = 0
  // On a phone the keyboard would cover half the list at once: they scroll first and search if they want.
  nextTick(() => { if (!sheet.value) search.value?.focus({ preventScroll: true }); reveal() })
})
const choose = (e: LykEvent) => { model.value = e.slug; emit('pick', e); close(true) }
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(count.value - 1, active.value + 1); if (active.value >= count.value - 3) void more(); reveal() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1); reveal() }
  else if (e.key === 'Home' && !q.value) { e.preventDefault(); active.value = 0; reveal() }
  else if (e.key === 'End' && !q.value) { e.preventDefault(); active.value = count.value - 1; reveal() }
  else if (e.key === 'Enter') { e.preventDefault(); clearTimeout(typing); const ev = flat.value[active.value]; if (ev) choose(ev) }
  else if (e.key === 'Tab') close()
}
/*
 * A list that drops down under the field reads best. When the field sits low on a larger screen, the
 * page first scrolls just enough for the whole list to fit below it (never past the sticky bar at the
 * top); only when the page can't scroll further does the list open above instead.
 */
const ROOM = 460
const scroller = (el: HTMLElement | null): HTMLElement => {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const y = getComputedStyle(n).overflowY
    if ((y === 'auto' || y === 'scroll') && n.scrollHeight > n.clientHeight) return n
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement
}
const openList = () => {
  const el = trigger.value
  if (!open.value && el && window.innerWidth >= 640) {
    const r = el.getBoundingClientRect()
    const short = ROOM - (window.innerHeight - r.bottom)
    const by = Math.min(short, r.top - 72)
    if (by > 0) scroller(el).scrollBy({ top: by, behavior: 'instant' as ScrollBehavior })
  }
  toggle()
}
const openKey = (e: KeyboardEvent) => { if (!open.value && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openList() } }
const position = (slug: string) => flat.value.findIndex((e) => e.slug === slug)

const dot: Record<Phase, string> = { now: 'bg-ok', upcoming: 'bg-info', past: 'bg-mute/50' }
const phaseText = (e: LykEvent, p: Phase) => (p === 'past' ? statusLabel(e.status === 'cancelled' ? 'cancelled' : 'ended') : p === 'now' ? statusLabel('live') : t('org.eventPicker.groups.upcoming'))
</script>

<template>
  <div>
    <button :id="id ?? `${uid}-b`" ref="trigger" type="button" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="`${uid}-list`" :aria-label="current ? `${label}: ${current.title}` : label"
      class="group flex min-h-[3.75rem] w-full items-center justify-between gap-3 rounded-card border bg-surface px-2.5 py-2 text-left field-draw focus-visible:outline-none"
      :class="open ? 'is-drawn bg-tint' : 'border-line hover:border-mute/40'" @click="openList" @keydown="openKey">
      <span class="flex min-w-0 items-center gap-3">
        <img v-if="current" :src="current.image" alt="" class="aspect-[4/3] h-11 shrink-0 rounded-[0.55rem] bg-tint object-cover">
        <span v-else class="grid h-11 w-[3.65rem] shrink-0 place-items-center rounded-[0.55rem] bg-tint"><CalendarSearch class="h-5 w-5 text-mute" :stroke-width="1.5" aria-hidden /></span>
        <span class="min-w-0">
          <span class="line-clamp-2 font-medium leading-snug [overflow-wrap:anywhere] sm:line-clamp-1" :class="current ? '' : 'text-mute/70'">{{ current?.title ?? t('org.eventPicker.choose') }}</span>
          <span v-if="current && currentPhase" class="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-mute">
            <i class="h-1.5 w-1.5 shrink-0 rounded-full" :class="[dot[currentPhase], currentPhase === 'now' ? 'animate-pulse' : '']" aria-hidden="true" />
            <span class="truncate">{{ [when(current), where(current)].filter(Boolean).join(' · ') }}</span>
          </span>
        </span>
      </span>
      <span class="flex shrink-0 items-center gap-2 pr-1.5">
        <span v-if="total && total > 1" class="hidden rounded-tag bg-tint px-2 py-0.5 text-xs tabular text-mute sm:inline">{{ t('org.eventPicker.count', { n: fmtNumber(total) }, total) }}</span>
        <ChevronsUpDown class="h-4 w-4 text-mute transition-colors group-hover:text-ink" aria-hidden />
      </span>
    </button>

    <Teleport to="body">
      <Transition :name="sheet ? 'sheet-up' : 'pop'">
        <!-- z-[125]: above a dialog it may sit in, below confirm/idle prompts. -->
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div ref="panel" class="pointer-events-auto flex flex-col overflow-hidden"
            :class="sheet ? 'absolute inset-0 bg-surface pt-[env(safe-area-inset-top)]' : 'pop-panel rounded-card border border-line bg-surface/95 shadow-lift backdrop-blur-2xl'" :style="sheet ? undefined : style">
            <div v-if="sheet" class="flex shrink-0 items-center justify-between gap-3 px-4 pb-1 pt-3">
              <p class="font-display text-xl font-semibold">{{ label }}</p>
              <button type="button" class="grid h-11 w-11 place-items-center rounded-full bg-tint text-ink" :aria-label="t('common.close')" @click="close(true)"><X class="h-5 w-5" aria-hidden /></button>
            </div>

            <div class="relative shrink-0" :class="sheet ? 'px-4 pb-3 pt-2' : 'border-b border-line p-1.5'">
              <Search class="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-mute" :class="sheet ? 'left-7 -mt-0.5' : 'left-4.5'" aria-hidden />
              <input ref="search" v-model="q" type="text" role="combobox" aria-autocomplete="list" aria-expanded="true" :aria-controls="`${uid}-list`"
                :aria-activedescendant="flat[active] ? `${uid}-${flat[active]!.slug}` : undefined" :aria-label="t('org.eventPicker.search')" :placeholder="t('org.eventPicker.search')"
                autocomplete="off" enterkeyhint="search" :spellcheck="false" class="field-bare w-full rounded-ctl py-2.5 pl-10 pr-10 text-base placeholder:text-mute/70" :class="sheet ? 'bg-tint' : 'bg-transparent'" @keydown="onKey">
              <button v-if="q" type="button" class="absolute top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" :class="sheet ? 'right-6 -mt-0.5' : 'right-3'" :aria-label="t('org.eventPicker.clear')" @click="q = ''; search?.focus()"><X class="h-4 w-4" aria-hidden /></button>
            </div>
            <p class="sr-only" aria-live="polite">{{ q.trim() && found !== null ? t('org.eventPicker.results', { n: found }, found) : '' }}</p>

            <div :id="`${uid}-list`" ref="listEl" role="listbox" :aria-label="label" :aria-busy="reading || undefined" class="min-h-0 flex-1 overflow-y-auto overscroll-contain" :class="sheet ? 'px-2 pb-[max(1rem,env(safe-area-inset-bottom))]' : 'max-h-[24rem] px-1.5 pb-1.5'" @scroll.passive="fill">
              <div v-for="g in groups" :key="g.phase" role="group" :aria-labelledby="`${uid}-g-${g.phase}`" class="[&+&]:mt-1.5">
                <p :id="`${uid}-g-${g.phase}`" class="sticky top-0 z-[1] flex items-center gap-2 bg-surface/95 px-3 pb-1 pt-2 text-[0.72rem] font-semibold text-mute backdrop-blur">
                  <i class="h-1.5 w-1.5 rounded-full" :class="dot[g.phase]" aria-hidden="true" />{{ t(`org.eventPicker.groups.${g.phase}`) }}
                </p>
                <div v-for="e in g.items" :id="`${uid}-${e.slug}`" :key="e.slug" role="option" :aria-selected="e.slug === model" :data-active="position(e.slug) === active"
                  class="flex cursor-pointer items-center gap-3 rounded-ctl px-2.5 py-2 transition-colors" :class="[sheet ? 'min-h-16' : 'min-h-14', (position(e.slug) === active && !sheet) ? 'bg-tint' : 'active:bg-tint', e.slug === model ? 'bg-brand/8' : '']"
                  @mouseenter="active = position(e.slug)" @click="choose(e)">
                  <img :src="e.image" alt="" loading="lazy" class="aspect-[4/3] h-10 shrink-0 rounded-[0.5rem] bg-tint object-cover" :class="g.phase === 'past' ? 'opacity-70 grayscale-[35%]' : ''">
                  <span class="min-w-0 flex-1">
                    <span class="block text-[0.95rem] leading-snug" :class="[e.slug === model ? 'font-semibold' : 'font-medium', sheet ? 'line-clamp-2 [overflow-wrap:anywhere]' : 'truncate']"><template v-for="(p, i) in parts(e.title)" :key="i"><mark v-if="p.hit" class="rounded-[3px] bg-brand/20 text-ink">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></span>
                    <span class="mt-0.5 block truncate text-xs text-mute">
                      <span v-if="e.status === 'cancelled'" class="font-medium text-bad">{{ phaseText(e, g.phase) }} · </span><span v-if="sheet" class="tabular">{{ t('org.eventPicker.sold', { n: fmtNumber(soldOf(e)) }) }} · </span>{{ [when(e), where(e)].filter(Boolean).join(' · ') }}
                    </span>
                  </span>
                  <Check v-if="sheet && e.slug === model" class="h-5 w-5 shrink-0 text-brand-ink" :stroke-width="2.25" aria-hidden />
                  <span v-if="!sheet" class="flex shrink-0 flex-col items-end gap-0.5">
                    <Check v-if="e.slug === model" class="h-4 w-4 text-brand-ink" :stroke-width="2.25" aria-hidden />
                    <span class="text-xs tabular text-mute">{{ t('org.eventPicker.sold', { n: fmtNumber(soldOf(e)) }) }}</span>
                  </span>
                </div>
              </div>

              <div v-if="!count && reading" class="space-y-1 pt-1.5" role="presentation" :aria-label="t('common.loading')">
                <div v-for="i in 4" :key="i" class="flex items-center gap-3 px-2.5 py-2"><span class="skel aspect-[4/3] h-10 rounded-[0.5rem]" /><span class="flex-1 space-y-1.5"><span class="skel block h-3.5 w-3/4 rounded" /><span class="skel block h-3 w-1/2 rounded" /></span></div>
              </div>
              <div v-else-if="failed" class="px-4 py-8 text-center" role="alert">
                <p class="text-sm text-mute">{{ t('auth.err.network') }}</p>
                <button type="button" class="mt-2 text-sm font-semibold text-brand-ink hover:underline" @click="retry">{{ t('common.retry') }}</button>
              </div>
              <p v-else-if="count && !done" class="flex items-center justify-center gap-2 py-3 text-xs text-mute" role="presentation"><LoaderCircle class="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />{{ t('common.loading') }}</p>
              <div v-else-if="!count && q.trim()" class="px-4 py-10 text-center" role="presentation">
                <span class="mx-auto grid h-11 w-11 place-items-center rounded-full bg-tint text-mute"><CalendarSearch class="h-5 w-5" aria-hidden /></span>
                <p class="mt-3 text-sm font-semibold [overflow-wrap:anywhere]">{{ t('org.eventPicker.none', { q: q.trim() }) }}</p>
                <p class="mt-1 text-sm text-mute">{{ t('org.eventPicker.noneHint') }}</p>
                <button type="button" class="mt-3 text-sm font-semibold text-brand-ink hover:underline" @click="q = ''; search?.focus()">{{ t('org.eventPicker.clear') }}</button>
              </div>
            </div>

            <p v-if="!sheet" class="hidden shrink-0 items-center gap-3 border-t border-line px-3.5 py-2 text-[0.7rem] text-mute sm:flex" aria-hidden="true">
              <span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> {{ t('org.eventPicker.keys.move') }}</span>
              <span><kbd class="kbd">↵</kbd> {{ t('org.eventPicker.keys.pick') }}</span>
              <span><kbd class="kbd">Esc</kbd> {{ t('org.eventPicker.keys.close') }}</span>
            </p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.kbd { display: inline-grid; min-width: 1.25rem; place-items: center; border-radius: 0.3rem; border: 1px solid var(--line); background: var(--tint); padding: 0 0.25rem; font: inherit; font-size: 0.65rem; line-height: 1.1rem; color: var(--ink-2); }
.sheet-up-enter-active, .sheet-up-leave-active { transition: transform .32s cubic-bezier(.32, .72, 0, 1), opacity .2s ease; }
.sheet-up-enter-from, .sheet-up-leave-to { transform: translateY(100%); opacity: .6; }
@media (prefers-reduced-motion: reduce) {
  .sheet-up-enter-active, .sheet-up-leave-active { transition: opacity .15s ease; }
  .sheet-up-enter-from, .sheet-up-leave-to { transform: none; opacity: 0; }
}
</style>
