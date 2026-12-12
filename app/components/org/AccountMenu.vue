<script setup lang="ts">
import { ArrowLeft, Check, ChevronRight, ChevronsUpDown, ExternalLink, LoaderCircle, MessageCircleQuestionMark, LogOut, Plus, Search, Settings, Ticket, X } from 'lucide-vue-next'
import { homeFor, orgRel, roleLabel, routeAllowed, type OrgRole } from '~/composables/useOrgNav'
import type { ApiWorkspace } from '~/utils/api'
const props = withDefaults(defineProps<{ name?: string; sub?: string; initial?: string; roles?: boolean; switcher?: boolean }>(), { name: undefined, sub: undefined, initial: undefined })
const { t } = useI18n()
const localePath = useLocalePath()
const orgPath = useOrgPath()
const route = useRoute()
const org = useOrganizer()
const roleList = ['owner', 'manager', 'door'] as const
/*
 * One menu, two shapes.
 *  - Wider screens: a popover. Header and footer stay put and only the middle scrolls, so Sign out is
 *    always inside the menu. A long list of organizers scrolls on its own, under a search field.
 *  - Phones: a bottom sheet with two screens. The first is short and calm: who you are, the organizer
 *    you are working in, a few places to go, language and theme, sign out. Tapping the organizer opens
 *    the second screen, the full list, with room for big rows and a search field. Drag the sheet down,
 *    tap outside or tap × to close.
 */
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 320, estHeight: 560, maxHeight: 720 })
const go = (to: string) => { close(); navigateTo(orgPath(to)) }
const auth = useAuth()
const { workspaceName, workspace } = useOrgRole()

// The person: shown at the top of the menu. Sample accounts (name passed in) keep their initial.
const user = computed(() => auth.state.value.user)
const person = computed(() => props.name ?? user.value?.full_name ?? user.value?.email ?? '')
const sub = computed(() => props.sub ?? user.value?.email ?? '')
const avatar = computed(() => (props.name === undefined ? user.value?.avatar : null))
const initial = computed(() => props.initial ?? (person.value.trim().charAt(0).toUpperCase() || 'L'))
// The organizer being worked in: shown on the button, so it's clear where you are.
const orgName = computed(() => props.name ?? (workspaceName.value || person.value))

// Switching organizers: the ones they own, then the teams they joined, each A to Z, and a way to open another.
const toast = useToast()
const spaces = computed(() => (props.switcher ? auth.state.value.workspaces : []))
// The API finds them by name (GET /organizers/workspaces?q=), as they are called now.
const api = useApi()
const finder = useApiSearch<ApiWorkspace>(async (q) => (await api.get<ApiWorkspace[]>(`/organizers/workspaces?q=${encodeURIComponent(q)}`, true)).data)
const { q: query, searching, failed: searchFailed } = finder
const many = computed(() => spaces.value.length > 6) // past this, a search field and a list that scrolls on its own
const byName = (a: ApiWorkspace, b: ApiWorkspace) => a.organizer_name.localeCompare(b.organizer_name, undefined, { sensitivity: 'base' })
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase()
const groups = computed(() => {
  if (searchFailed.value) return []
  const shown = (finder.results.value ?? spaces.value).slice().sort(byName)
  return [
    { id: 'own', label: t('org.workspace.yourOrganizers'), items: shown.filter((w) => w.is_account_owner) },
    { id: 'teams', label: t('org.workspace.teams'), items: shown.filter((w) => !w.is_account_owner) },
  ].filter((g) => g.items.length)
})
const results = computed(() => groups.value.flatMap((g) => g.items))
/** The organizer name cut around what was searched for, so the match stands out. */
const parts = (name: string) => {
  const q = fold(query.value.trim())
  const at = q ? fold(name).indexOf(q) : -1
  if (at < 0) return [{ text: name, hit: false }]
  return [{ text: name.slice(0, at), hit: false }, { text: name.slice(at, at + q.length), hit: true }, { text: name.slice(at + q.length), hit: false }].filter((p) => p.text)
}
const lower = (w: ApiWorkspace) => w.role.toLowerCase() as OrgRole
const isActive = (w: ApiWorkspace) => workspace.value?.organizer_id === w.organizer_id
const roleOf = (w: ApiWorkspace) => (w.is_account_owner ? t('org.workspace.owner') : roleLabel(lower(w)))
// What waits in each organizer's own bell (the account's own news is in every bell, so it isn't counted here).
const { state: inbox } = useNotifications()
const unread = (w: ApiWorkspace) => inbox.value.byOrganizer[w.organizer_id] ?? null
const badge = (c: { count: number; capped: boolean }) => (c.capped ? '99+' : String(c.count))
/** Unread waiting in the organizers that are not open: a dot on the button, a line in the phone menu. */
const elsewhere = computed(() => Object.entries(inbox.value.byOrganizer).filter(([id]) => id !== workspace.value?.organizer_id && spaces.value.some((w) => w.organizer_id === id)).reduce((n, [, c]) => n + c.count, 0))
// The address names the organizer: switching is going to the same section of the other one, when its
// role there allows it (an event belongs to one organizer, so from an event page it is the dashboard).
const switchTo = async (w: ApiWorkspace) => {
  close()
  if (isActive(w)) return
  const here = orgRel(route.path)
  const section = here.startsWith('/organizer/events/') || here === '/organizer/new' ? '/organizer' : here
  const page = routeAllowed(section, lower(w)) && section !== '/organizer' ? section : homeFor(lower(w))
  await navigateTo(orgPath(page, w.organizer_id))
  if (isActive(w)) toast.push(t('org.workspace.switched', { org: w.organizer_name, role: roleLabel(lower(w)) }))
}
const creating = ref(false)
const askCreate = () => { close(); creating.value = true }
const created = (profile: { id: string }) => navigateTo(orgPath('/organizer', profile.id))

// Phones: the first screen, or the list of organizers.
const view = ref<'home' | 'orgs'>('home')
const list = ref<HTMLElement | null>(null)
const search = ref<HTMLInputElement | null>(null)
const showOrgs = async () => {
  view.value = 'orgs'
  await new Promise((r) => setTimeout(r, 200)) // after the slide-in
  list.value?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView({ block: 'center' })
}
const showHome = () => { view.value = 'home'; query.value = '' }

// Opening: a fresh search, the current organizer in view, and on phones the page behind stays still.
const drag = ref(0)
watch(open, async (v) => {
  if (import.meta.client) document.documentElement.style.overflow = v && sheet.value ? 'hidden' : ''
  if (!v) return
  query.value = ''
  view.value = 'home'
  drag.value = 0
  await nextTick()
  list.value?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' })
  // A keyboard is right there on wider screens: start typing to find an organizer. Phones keep theirs closed.
  if (many.value && !sheet.value) search.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => { if (import.meta.client) document.documentElement.style.overflow = '' })

// Arrow keys move through the menu; from the search field, Enter opens the first match.
const items = () => [...(panel.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])].filter((el) => el.offsetParent !== null)
const onKeys = (e: KeyboardEvent) => {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || (e.target as HTMLElement).tagName === 'INPUT') return
  const all = items()
  if (!all.length) return
  e.preventDefault()
  const at = all.indexOf(document.activeElement as HTMLElement)
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : e.key === 'ArrowDown' ? (at + 1) % all.length : at <= 0 ? all.length - 1 : at - 1
  all[next]?.focus()
  all[next]?.scrollIntoView({ block: 'nearest' })
}
const onSearchEnter = async () => { if (!(await finder.settle()) || !open.value) return; const first = results.value[0]; if (first) void switchTo(first) }
const clearSearch = () => { query.value = ''; search.value?.focus() }

// Phones: drag the sheet down by its top to close it, the way native sheets do.
let startY = 0
let startT = 0
let dragging = false
const dragStart = (e: PointerEvent) => {
  if (!sheet.value || (e.target as HTMLElement).closest('button')) return
  dragging = true; startY = e.clientY; startT = e.timeStamp
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const dragMove = (e: PointerEvent) => { if (dragging) drag.value = Math.max(0, e.clientY - startY) }
const dragEnd = (e: PointerEvent) => {
  if (!dragging) return
  dragging = false
  const fast = drag.value / Math.max(1, e.timeStamp - startT) > 0.6
  if (drag.value > 110 || (fast && drag.value > 30)) close(true)
  else drag.value = 0
}
const sheetStyle = computed(() => (drag.value ? { transform: `translateY(${drag.value}px)`, transition: 'none' } : undefined))

// Signing out is confirmed first: one stray tap in this menu shouldn't end the session.
const confirming = ref(false)
const askSignOut = () => { close(); confirming.value = true }
const signedOut = () => navigateTo(localePath('/'))
const item = 'flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-tint focus-visible:bg-tint focus-visible:outline-none'
const row = 'flex min-h-[3.25rem] w-full items-center gap-3.5 px-4 py-2.5 text-left text-[0.95rem] active:bg-tint focus-visible:bg-tint focus-visible:outline-none'
</script>

<template>
  <div>
    <button ref="trigger" type="button" class="relative flex h-9 max-w-[14rem] items-center gap-2 rounded-full ring-2 ring-transparent transition-shadow before:absolute before:-inset-1 before:content-[''] hover:ring-line sm:before:hidden" :class="switcher ? 'sm:bg-grp sm:pr-2.5' : ''" :aria-label="switcher ? t('org.workspace.menu', { org: orgName }) + (elsewhere ? `. ${t('org.workspace.elsewhere', { n: elsewhere }, elsewhere)}` : '') : t('org.account.menu')" aria-haspopup="menu" :aria-expanded="open" @click="toggle">
      <UiAvatar :avatar="avatar" :name="initial" class="h-9 w-9 text-sm" />
      <template v-if="switcher"><span class="hidden min-w-0 truncate text-sm font-semibold sm:block">{{ orgName }}</span><ChevronsUpDown class="hidden h-3.5 w-3.5 shrink-0 text-mute sm:block" aria-hidden /></template>
      <!-- Something new in another organizer: a quiet dot; the count is inside. -->
      <span v-if="switcher && elsewhere" class="absolute left-[1.6rem] top-0 h-2.5 w-2.5 rounded-full bg-brand ring-2 ring-paper" aria-hidden="true" />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/45" :style="drag ? { opacity: String(Math.max(0.2, 1 - drag / 400)) } : undefined" aria-hidden="true" @click="close()" />

          <!-- Phones: a bottom sheet with two screens. -->
          <div v-if="sheet" ref="panel" role="menu" :aria-label="t('org.account.label')"
            class="pop-panel acct-sheet pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-panel bg-surface shadow-lift"
            :class="view === 'orgs' ? 'h-[min(90dvh,46rem)]' : 'max-h-[min(90dvh,46rem)]'" :style="sheetStyle" @keydown="onKeys">
            <!-- The top of the sheet: drag it down to close. -->
            <div class="shrink-0 touch-none select-none" @pointerdown="dragStart" @pointermove="dragMove" @pointerup="dragEnd" @pointercancel="dragEnd">
              <div class="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
              <div v-if="view === 'home'" class="flex items-center gap-3 px-4 pb-3 pt-3">
                <UiAvatar :avatar="avatar" :name="initial" class="h-11 w-11" />
                <span class="min-w-0 flex-1"><span class="block truncate font-semibold">{{ person }}</span><span class="block truncate text-sm text-mute">{{ sub }}</span></span>
                <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint text-ink/80" :aria-label="t('common.close')" @click="close(true)"><X class="h-5 w-5" aria-hidden /></button>
              </div>
              <div v-else class="flex items-center gap-2 px-2 pb-2 pt-2">
                <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink/80 active:bg-tint" :aria-label="t('common.back')" @click="showHome"><ArrowLeft class="h-5 w-5" aria-hidden /></button>
                <span class="min-w-0 flex-1 text-center"><span class="block truncate font-semibold">{{ t('org.workspace.switchTitle') }}</span><span class="block text-xs text-mute">{{ t('org.workspace.count', { n: spaces.length }, spaces.length) }}</span></span>
                <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint text-ink/80" :aria-label="t('common.close')" @click="close(true)"><X class="h-5 w-5" aria-hidden /></button>
              </div>
            </div>

            <Transition :name="view === 'orgs' ? 'acct-fwd' : 'acct-back'" mode="out-in">
              <!-- Screen 1: short, so everything is in reach of a thumb. -->
              <div v-if="view === 'home'" key="home" class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <template v-if="switcher">
                  <p class="px-1 pb-1.5 text-xs font-semibold text-mute">{{ t('org.workspace.workingIn') }}</p>
                  <button type="button" role="menuitem" class="flex w-full items-center gap-3.5 rounded-card bg-grp p-3.5 text-left active:bg-tint-2" aria-haspopup="menu" @click="showOrgs">
                    <UiOrgMark :src="workspace?.logo_url" :name="orgName" active class="h-11 w-11 rounded-xl text-base" />
                    <span class="min-w-0 flex-1">
                      <span class="block truncate font-semibold">{{ orgName }}</span>
                      <span class="flex min-w-0 items-center gap-1.5 text-sm text-mute"><UiFlag v-if="workspace?.country" :country="workspace.country" class="!h-[11px] !w-[15px]" /><span class="truncate">{{ workspace ? roleOf(workspace) : t('org.workspace.owner') }}</span></span>
                    </span>
                    <span class="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand-ink">{{ spaces.length > 1 ? t('org.workspace.switch') : t('org.workspace.create.open') }}<ChevronRight class="h-4 w-4" aria-hidden /></span>
                  </button>
                  <button v-if="elsewhere" type="button" class="mt-1.5 flex min-h-10 w-full items-center gap-2 rounded-xl px-1 text-left text-sm text-mute active:bg-tint" @click="showOrgs">
                    <span class="h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden="true" />{{ t('org.workspace.elsewhere', { n: elsewhere }, elsewhere) }}
                  </button>
                </template>

                <div v-if="roles" class="mt-5"><p class="px-1 pb-1.5 text-xs font-semibold text-mute">{{ t('org.account.previewAs') }}</p><div class="flex rounded-card bg-tint p-1" role="radiogroup" :aria-label="t('org.team.previewRole')"><button v-for="r in roleList" :key="r" type="button" role="radio" :aria-checked="org.role === r" class="min-h-10 min-w-0 flex-1 truncate rounded-ctl px-2 text-sm font-semibold transition-colors" :class="org.role === r ? 'bg-pick text-on-pick' : 'text-mute'" @click="org.role = r">{{ t(`org.account.role.${r}`) }}</button></div></div>

                <div class="mt-5 overflow-hidden rounded-card bg-grp">
                  <button type="button" role="menuitem" :class="row" @click="go('/organizer/settings')"><Settings class="h-5 w-5 shrink-0 text-mute" aria-hidden /><span class="min-w-0 flex-1 truncate">{{ t('org.nav.settings') }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute/70" aria-hidden /></button>
                  <button type="button" role="menuitem" :class="[row, 'border-t border-sep']" @click="go('/account')"><Ticket class="h-5 w-5 shrink-0 text-mute" aria-hidden /><span class="min-w-0 flex-1 truncate">{{ t('me.org.buyerSide') }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute/70" aria-hidden /></button>
                  <button type="button" role="menuitem" :class="[row, 'border-t border-sep']" @click="go('/')"><ExternalLink class="h-5 w-5 shrink-0 text-mute" aria-hidden /><span class="min-w-0 flex-1 truncate">{{ t('org.nav.viewSite') }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute/70" aria-hidden /></button>
                  <button type="button" role="menuitem" :class="[row, 'border-t border-sep']" @click="go('/support')"><MessageCircleQuestionMark class="h-5 w-5 shrink-0 text-mute" aria-hidden /><span class="min-w-0 flex-1 truncate">{{ t('org.nav.help') }}</span><ChevronRight class="h-4 w-4 shrink-0 text-mute/70" aria-hidden /></button>
                </div>

                <div class="mt-5" role="group" :aria-label="t('org.workspace.display')">
                  <p class="px-1 pb-1.5 text-xs font-semibold text-mute">{{ t('org.workspace.display') }}</p>
                  <div class="flex items-center gap-2"><LanguageSwitcher inline class="min-w-0 flex-1" /><ThemeToggle /></div>
                </div>

                <button type="button" role="menuitem" class="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-card bg-bad-tint/70 text-[0.95rem] font-semibold text-bad active:bg-bad-tint" aria-haspopup="dialog" @click="askSignOut"><LogOut class="h-5 w-5" aria-hidden /> {{ t('org.account.signOut') }}</button>
              </div>

              <!-- Screen 2: every organizer, with room to breathe. -->
              <div v-else key="orgs" class="flex min-h-0 flex-1 flex-col">
                <label v-if="many" class="mx-4 mb-1 flex shrink-0 items-center gap-2.5 rounded-ctl bg-tint px-3.5 py-2.5">
                  <LoaderCircle v-if="searching" class="h-[1.1rem] w-[1.1rem] shrink-0 animate-spin text-mute" aria-hidden /><Search v-else class="h-[1.1rem] w-[1.1rem] shrink-0 text-mute" aria-hidden />
                  <input ref="search" v-model="query" type="search" enterkeyhint="go" maxlength="100" class="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mute" :placeholder="t('org.workspace.find')" :aria-label="t('org.workspace.find')" @keydown.enter.prevent="onSearchEnter">
                </label>
                <div ref="list" class="acct-fade min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 transition-opacity duration-200" :class="searching ? 'opacity-60' : ''" :aria-busy="searching || undefined">
                  <div v-for="g in groups" :key="g.id" role="group" :aria-label="g.label" class="mb-2">
                    <p class="sticky top-0 z-[1] bg-surface px-1 pb-1.5 pt-2.5 text-xs font-semibold text-mute">{{ g.label }} <span class="font-normal">· {{ g.items.length }}</span></p>
                    <div class="overflow-hidden rounded-card bg-grp">
                      <button v-for="(w, i) in g.items" :key="w.organizer_id" type="button" role="menuitemradio" :aria-checked="isActive(w)" :class="[row, 'min-h-[3.75rem]', i ? 'border-t border-sep' : '']" @click="switchTo(w)">
                        <UiOrgMark :src="w.logo_url" :name="w.organizer_name" :active="isActive(w)" class="h-10 w-10 rounded-xl text-sm" />
                        <span class="min-w-0 flex-1">
                          <span class="block truncate font-semibold"><template v-for="(p, k) in parts(w.organizer_name)" :key="k"><mark v-if="p.hit" class="rounded-sm bg-brand/20 text-inherit">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></span>
                          <span class="flex min-w-0 items-center gap-1.5 text-sm text-mute"><UiFlag v-if="w.country" :country="w.country" class="!h-[11px] !w-[15px]" /><span class="truncate">{{ roleOf(w) }}</span></span>
                        </span>
                        <span v-if="unread(w)" class="min-w-6 shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-on-brand"><span aria-hidden="true">{{ badge(unread(w)!) }}</span><span class="sr-only">{{ t('org.workspace.unread', { n: badge(unread(w)!) }) }}</span></span>
                        <Check v-if="isActive(w)" class="h-5 w-5 shrink-0 text-brand-ink" aria-hidden />
                      </button>
                    </div>
                  </div>
                  <div v-if="searchFailed" class="px-2 py-10 text-center" role="alert">
                    <p class="font-semibold">{{ t('auth.err.network') }}</p>
                    <button type="button" class="mt-2 min-h-10 text-sm font-semibold text-brand-ink" @click="finder.ask">{{ t('common.retry') }}</button>
                  </div>
                  <div v-else-if="query && !groups.length" class="px-2 py-10 text-center">
                    <p class="font-semibold">{{ t('org.workspace.noMatch') }}</p>
                    <button type="button" class="mt-2 min-h-10 text-sm font-semibold text-brand-ink" @click="clearSearch">{{ t('org.workspace.clear') }}</button>
                  </div>
                </div>
                <div class="shrink-0 border-t border-sep px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
                  <button type="button" role="menuitem" class="flex min-h-12 w-full items-center justify-center gap-2 rounded-card bg-tint text-[0.95rem] font-semibold active:bg-tint-2" aria-haspopup="dialog" @click="askCreate"><Plus class="h-5 w-5" aria-hidden /> {{ t('org.workspace.create.open') }}</button>
                </div>
              </div>
            </Transition>
          </div>

          <!-- Wider screens: a popover. -->
          <div v-else ref="panel" role="menu" :aria-label="t('org.account.label')"
            class="pop-panel pointer-events-auto flex flex-col overflow-hidden rounded-card border border-sep bg-surface/95 shadow-lift backdrop-blur-2xl"
            :style="style" @keydown="onKeys">
            <!-- Who is signed in. -->
            <div class="flex shrink-0 items-center gap-3 px-4 pb-3 pt-3.5"><UiAvatar :avatar="avatar" :name="initial" class="h-10 w-10" /><span class="min-w-0"><span class="block truncate text-sm font-semibold">{{ person }}</span><span class="block truncate text-xs text-mute">{{ sub }}</span></span></div>

            <div class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain border-t border-sep">
              <div v-if="switcher" class="flex shrink-0 flex-col px-1.5 py-1.5">
                <!-- A long list: find by name, and the list scrolls on its own so everything below stays in view. -->
                <div v-if="many" class="shrink-0 px-1.5 pb-1 pt-0.5">
                  <label class="flex items-center gap-2 rounded-ctl bg-tint px-2.5 py-1.5 text-sm">
                    <LoaderCircle v-if="searching" class="h-4 w-4 shrink-0 animate-spin text-mute" aria-hidden /><Search v-else class="h-4 w-4 shrink-0 text-mute" aria-hidden />
                    <input ref="search" v-model="query" type="search" maxlength="100" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-mute" :placeholder="t('org.workspace.find')" :aria-label="t('org.workspace.find')" @keydown.enter.prevent="onSearchEnter" @keydown.down.prevent.stop="items()[0]?.focus()">
                    <span class="shrink-0 text-xs tabular-nums text-mute">{{ results.length }}</span>
                  </label>
                </div>
                <div ref="list" class="transition-opacity duration-200" :class="[many ? 'acct-fade h-[min(17rem,34dvh)] shrink-0 overflow-y-auto overscroll-contain pb-5' : '', searching ? 'opacity-60' : '']" :aria-busy="searching || undefined">
                  <div v-for="g in groups" :key="g.id" role="group" :aria-label="g.label">
                    <p class="px-3 pb-1 pt-1.5 text-xs font-semibold text-mute" :class="many ? 'sticky top-0 z-[1] bg-surface' : ''">{{ g.label }}<span v-if="many" class="font-normal"> · {{ g.items.length }}</span></p>
                    <button v-for="w in g.items" :key="w.organizer_id" type="button" role="menuitemradio" :aria-checked="isActive(w)" :class="[item, isActive(w) ? 'bg-tint/60' : '']" @click="switchTo(w)">
                      <UiOrgMark :src="w.logo_url" :name="w.organizer_name" :active="isActive(w)" class="h-8 w-8 rounded-lg text-xs" />
                      <span class="min-w-0 flex-1"><span class="block truncate font-semibold"><template v-for="(p, k) in parts(w.organizer_name)" :key="k"><mark v-if="p.hit" class="rounded-sm bg-brand/20 text-inherit">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></span><span class="flex min-w-0 items-center gap-1.5 text-xs text-mute"><UiFlag v-if="w.country" :country="w.country" class="!h-[11px] !w-[15px]" /><span class="truncate">{{ roleOf(w) }}</span></span></span>
                      <span v-if="unread(w)" class="min-w-5 shrink-0 rounded-full bg-brand px-1.5 py-px text-center text-[0.7rem] font-semibold tabular-nums leading-[1.125rem] text-on-brand"><span aria-hidden="true">{{ badge(unread(w)!) }}</span><span class="sr-only">{{ t('org.workspace.unread', { n: badge(unread(w)!) }) }}</span></span>
                      <Check v-if="isActive(w)" class="h-4 w-4 shrink-0 text-brand-ink" aria-hidden />
                    </button>
                  </div>
                  <div v-if="searchFailed" class="px-3 py-5 text-center text-sm" role="alert"><p class="text-mute">{{ t('auth.err.network') }}</p><button type="button" class="mt-1 font-semibold text-brand-ink" @click="finder.ask">{{ t('common.retry') }}</button></div>
                  <div v-else-if="query && !groups.length" class="px-3 py-5 text-center text-sm"><p class="text-mute">{{ t('org.workspace.noMatch') }}</p><button type="button" class="mt-1 font-semibold text-brand-ink" @click="clearSearch">{{ t('org.workspace.clear') }}</button></div>
                </div>
                <button type="button" role="menuitem" :class="[item, 'mt-0.5 shrink-0 font-semibold']" aria-haspopup="dialog" @click="askCreate">
                  <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dashed border-line text-mute" aria-hidden="true"><Plus class="h-4 w-4" /></span>
                  <span class="min-w-0 truncate">{{ t('org.workspace.create.open') }}</span>
                </button>
                <p v-if="many" class="shrink-0 px-3 pb-0.5 pt-1 text-[0.7rem] text-mute">{{ t('org.workspace.keysHint') }}</p>
              </div>
              <div v-if="roles" class="shrink-0 border-t border-sep px-3 py-2.5"><p class="text-xs font-semibold text-mute">{{ t('org.account.previewAs') }}</p><div class="mt-1.5 flex rounded-card bg-tint p-0.5" role="radiogroup" :aria-label="t('org.team.previewRole')"><button v-for="r in roleList" :key="r" type="button" role="radio" :aria-checked="org.role === r" class="min-w-0 flex-1 truncate rounded-tag px-2 py-1.5 text-xs font-semibold capitalize transition-[color,background-color,border-color,opacity,transform]" :class="org.role === r ? 'bg-pick text-on-pick' : 'text-mute hover:text-ink'" @click="org.role = r">{{ t(`org.account.role.${r}`) }}</button></div></div>
            </div>

            <!-- Always visible, whatever the height of the list above. -->
            <div class="shrink-0 border-t border-sep p-1.5">
              <button type="button" role="menuitem" :class="item" @click="go('/organizer/settings')"><Settings class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="min-w-0 truncate">{{ t('org.nav.settings') }}</span></button>
              <button type="button" role="menuitem" :class="item" @click="go('/account')"><Ticket class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="min-w-0 truncate">{{ t('me.org.buyerSide') }}</span></button>
              <button type="button" role="menuitem" :class="item" @click="go('/')"><ExternalLink class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="min-w-0 truncate">{{ t('org.nav.viewSite') }}</span></button>
              <button type="button" role="menuitem" :class="item" @click="go('/support')"><MessageCircleQuestionMark class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="min-w-0 truncate">{{ t('org.nav.help') }}</span></button>
              <button type="button" role="menuitem" :class="[item, 'text-bad hover:bg-bad-tint focus-visible:bg-bad-tint']" aria-haspopup="dialog" @click="askSignOut"><LogOut class="h-4 w-4 shrink-0" aria-hidden /> {{ t('org.account.signOut') }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
    <AuthSignOutDialog v-model:open="confirming" @done="signedOut" />
    <OrgCreateOrganizerDialog v-if="switcher" v-model:open="creating" @created="created" />
  </div>
</template>

<style scoped>
/* The sheet settles back with a little spring when a drag is let go short of closing. */
.acct-sheet { transition: transform 0.32s var(--ease-out-expo, cubic-bezier(0.16, 1, 0.3, 1)); }
/* Moving between the sheet's two screens: forward slides in from the right, back from the left. */
.acct-fwd-enter-active, .acct-fwd-leave-active, .acct-back-enter-active, .acct-back-leave-active { transition: opacity 0.14s ease, transform 0.2s var(--ease-out-expo, cubic-bezier(0.16, 1, 0.3, 1)); }
.acct-fwd-enter-from, .acct-back-leave-to { opacity: 0; transform: translateX(24px); }
.acct-fwd-leave-to, .acct-back-enter-from { opacity: 0; transform: translateX(-24px); }
/* A long list fades at its bottom edge, so it reads as "there is more" rather than cut off. */
.acct-fade { mask-image: linear-gradient(to bottom, #000 calc(100% - 1.25rem), transparent); }
@media (prefers-reduced-motion: reduce) {
  .acct-sheet, .acct-fwd-enter-active, .acct-fwd-leave-active, .acct-back-enter-active, .acct-back-leave-active { transition: none; }
}
</style>
