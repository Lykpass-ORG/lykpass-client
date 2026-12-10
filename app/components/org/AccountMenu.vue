<script setup lang="ts">
import { Check, ChevronsUpDown, ExternalLink, LifeBuoy, LogOut, Plus, Search, Settings } from 'lucide-vue-next'
import { homeFor, orgRel, roleLabel, routeAllowed, type OrgRole } from '~/composables/useOrgNav'
import type { ApiWorkspace } from '~/utils/api'
const props = withDefaults(defineProps<{ name?: string; sub?: string; initial?: string; roles?: boolean; switcher?: boolean }>(), { name: undefined, sub: undefined, initial: undefined })
const { t } = useI18n()
const localePath = useLocalePath()
const orgPath = useOrgPath()
const route = useRoute()
const org = useOrganizer()
const roleList = ['owner', 'manager', 'door'] as const
// Header and footer stay put; only the middle scrolls, so Sign out is always inside the menu.
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 304, estHeight: 480, maxHeight: 620 })
const go = (to: string) => { close(); navigateTo(orgPath(to)) }
const auth = useAuth()
const { workspaceName, workspace } = useOrgRole()

// The person: shown at the top of the menu. Sample accounts (name passed in) keep their initial.
const user = computed(() => auth.state.value.user)
const person = computed(() => props.name ?? user.value?.full_name ?? user.value?.email ?? '')
const sub = computed(() => props.sub ?? user.value?.email ?? t('org.account.sample'))
const avatar = computed(() => (props.name === undefined ? user.value?.avatar : null))
const initial = computed(() => props.initial ?? (person.value.trim().charAt(0).toUpperCase() || 'L'))
// The organizer being worked in: shown on the button, so it's clear where you are.
const orgName = computed(() => props.name ?? (workspaceName.value || person.value))

// Switching organizers: the ones they own, then the teams they joined, and a way to open another.
const toast = useToast()
const spaces = computed(() => (props.switcher ? auth.state.value.workspaces : []))
const query = ref('')
const searchable = computed(() => spaces.value.length > 6) // door staff can be on many teams
const groups = computed(() => {
  const q = query.value.trim().toLocaleLowerCase()
  const shown = q ? spaces.value.filter((w) => w.organizer_name.toLocaleLowerCase().includes(q)) : spaces.value
  return [
    { id: 'own', label: t('org.workspace.yourOrganizers'), items: shown.filter((w) => w.is_account_owner) },
    { id: 'teams', label: t('org.workspace.teams'), items: shown.filter((w) => !w.is_account_owner) },
  ].filter((g) => g.items.length)
})
const lower = (w: ApiWorkspace) => w.role.toLowerCase() as OrgRole
const isActive = (w: ApiWorkspace) => workspace.value?.organizer_id === w.organizer_id
// What waits in each organizer's own bell (the account's own news is in every bell, so it isn't counted here).
const { state: inbox } = useNotifications()
const unread = (w: ApiWorkspace) => inbox.value.byOrganizer[w.organizer_id] ?? null
const badge = (c: { count: number; capped: boolean }) => (c.capped ? '99+' : String(c.count))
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

// Opening: a fresh search, the current organizer in view, and on phones the page behind stays still.
const body = ref<HTMLElement | null>(null)
watch(open, async (v) => {
  if (import.meta.client) document.documentElement.style.overflow = v && sheet.value ? 'hidden' : ''
  if (!v) return
  query.value = ''
  await nextTick()
  body.value?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' })
})
onBeforeUnmount(() => { if (import.meta.client) document.documentElement.style.overflow = '' })

// Signing out is confirmed first: one stray tap in this menu shouldn't end the session.
const confirming = ref(false)
const askSignOut = () => { close(); confirming.value = true }
const signedOut = () => navigateTo(localePath('/'))
const item = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-tint focus-visible:bg-tint focus-visible:outline-none sm:min-h-10'
</script>

<template>
  <div>
    <button ref="trigger" type="button" class="flex h-9 max-w-[14rem] items-center gap-2 rounded-full ring-2 ring-transparent transition-shadow hover:ring-line" :class="switcher ? 'sm:bg-grp sm:pr-2.5' : ''" :aria-label="switcher ? t('org.workspace.menu', { org: orgName }) : t('org.account.menu')" aria-haspopup="menu" :aria-expanded="open" @click="toggle">
      <UiAvatar :avatar="avatar" :name="initial" class="h-9 w-9 text-sm" />
      <template v-if="switcher"><span class="hidden min-w-0 truncate text-sm font-semibold sm:block">{{ orgName }}</span><ChevronsUpDown class="hidden h-3.5 w-3.5 shrink-0 text-mute sm:block" aria-hidden /></template>
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="menu" :aria-label="t('org.account.label')"
            class="pop-panel pointer-events-auto flex flex-col overflow-hidden border border-sep bg-surface/95 shadow-lift backdrop-blur-2xl"
            :class="sheet ? 'absolute inset-x-0 bottom-0 max-h-[min(88dvh,44rem)] rounded-t-panel pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'rounded-card'"
            :style="sheet ? undefined : style">
            <!-- Who is signed in. -->
            <div class="shrink-0 px-1.5 pt-1.5">
              <div v-if="sheet" class="mx-auto mb-1 mt-0.5 h-1 w-9 rounded-full bg-line" aria-hidden="true" />
              <div class="flex items-center gap-3 px-3 pb-3 pt-2"><UiAvatar :avatar="avatar" :name="initial" class="h-10 w-10" /><span class="min-w-0"><span class="block truncate text-sm font-semibold">{{ person }}</span><span class="block truncate text-xs text-mute">{{ sub }}</span></span></div>
            </div>

            <!-- Everything that can grow scrolls here. -->
            <div ref="body" class="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-sep px-1.5">
              <div v-if="switcher" class="py-1.5">
                <label v-if="searchable" class="mx-1.5 mb-1 mt-0.5 flex items-center gap-2 rounded-ctl bg-tint px-2.5 py-1.5 text-sm">
                  <Search class="h-4 w-4 shrink-0 text-mute" aria-hidden />
                  <input v-model="query" type="search" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-mute" :placeholder="t('org.workspace.find')" :aria-label="t('org.workspace.find')" @keydown.stop>
                </label>
                <div v-for="g in groups" :key="g.id" role="group" :aria-label="g.label">
                  <p class="px-3 pb-1 pt-1.5 text-xs font-semibold text-mute">{{ g.label }}</p>
                  <button v-for="w in g.items" :key="w.organizer_id" type="button" role="menuitemradio" :aria-checked="isActive(w)" :class="[item, isActive(w) ? 'bg-tint/60' : '']" @click="switchTo(w)">
                    <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold" :class="isActive(w) ? 'bg-pick text-on-pick' : 'bg-tint-2 text-ink'" aria-hidden="true">{{ w.organizer_name.slice(0, 1).toUpperCase() }}</span>
                    <span class="min-w-0 flex-1"><span class="block truncate font-semibold">{{ w.organizer_name }}</span><span class="flex min-w-0 items-center gap-1.5 text-xs text-mute"><UiFlag v-if="w.country" :country="w.country" class="!h-[11px] !w-[15px]" /><span class="truncate">{{ w.is_account_owner ? t('org.workspace.owner') : roleLabel(lower(w)) }}</span></span></span>
                    <span v-if="unread(w)" class="min-w-5 shrink-0 rounded-full bg-brand px-1.5 py-px text-center text-[0.7rem] font-semibold tabular-nums leading-[1.125rem] text-on-brand"><span aria-hidden="true">{{ badge(unread(w)!) }}</span><span class="sr-only">{{ t('org.workspace.unread', { n: badge(unread(w)!) }) }}</span></span>
                    <Check v-if="isActive(w)" class="h-4 w-4 shrink-0 text-brand-ink" aria-hidden />
                  </button>
                </div>
                <p v-if="query && !groups.length" class="px-3 py-3 text-sm text-mute">{{ t('org.workspace.noMatch') }}</p>
                <button type="button" role="menuitem" :class="[item, 'font-semibold']" aria-haspopup="dialog" @click="askCreate">
                  <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dashed border-line text-mute" aria-hidden="true"><Plus class="h-4 w-4" /></span>
                  <span class="min-w-0 truncate">{{ t('org.workspace.create.open') }}</span>
                </button>
              </div>
              <div v-if="roles" class="border-t border-sep px-3 py-2.5"><p class="text-xs font-semibold text-mute">{{ t('org.account.previewAs') }}</p><div class="mt-1.5 flex rounded-card bg-tint p-0.5" role="radiogroup" :aria-label="t('org.team.previewRole')"><button v-for="r in roleList" :key="r" type="button" role="radio" :aria-checked="org.role === r" class="min-w-0 flex-1 truncate rounded-tag px-2 py-1.5 text-xs font-semibold capitalize transition-[color,background-color,border-color,opacity,transform]" :class="org.role === r ? 'bg-pick text-on-pick' : 'text-mute hover:text-ink'" @click="org.role = r">{{ t(`org.account.role.${r}`) }}</button></div></div>
              <div class="border-t border-sep px-3 py-2.5 sm:hidden" role="group" :aria-label="t('lang.label')">
                <p class="text-xs font-semibold text-mute">{{ t('lang.label') }}</p>
                <div class="mt-1.5 flex items-center gap-2"><LanguageSwitcher inline class="min-w-0 flex-1" /><ThemeToggle /></div>
              </div>
            </div>

            <!-- Always visible, whatever the height of the list above. -->
            <div class="shrink-0 border-t border-sep p-1.5">
              <div class="grid grid-cols-3 gap-1 sm:block">
                <button type="button" role="menuitem" :class="[item, 'max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:px-1 max-sm:text-center max-sm:text-xs']" @click="go('/organizer/settings')"><Settings class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="min-w-0 max-w-full max-sm:line-clamp-2 max-sm:hyphens-auto max-sm:break-words max-sm:leading-tight sm:truncate">{{ t('org.nav.settings') }}</span></button>
                <button type="button" role="menuitem" :class="[item, 'max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:px-1 max-sm:text-center max-sm:text-xs']" @click="go('/')"><ExternalLink class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="min-w-0 max-w-full max-sm:line-clamp-2 max-sm:hyphens-auto max-sm:break-words max-sm:leading-tight sm:truncate">{{ t('org.nav.viewSite') }}</span></button>
                <button type="button" role="menuitem" :class="[item, 'max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:px-1 max-sm:text-center max-sm:text-xs']" @click="go('/support')"><LifeBuoy class="h-4 w-4 shrink-0 text-mute" aria-hidden /><span class="min-w-0 max-w-full max-sm:line-clamp-2 max-sm:hyphens-auto max-sm:break-words max-sm:leading-tight sm:truncate">{{ t('org.nav.help') }}</span></button>
              </div>
              <button type="button" role="menuitem" :class="[item, 'mt-1 text-bad hover:bg-bad-tint focus-visible:bg-bad-tint max-sm:justify-center max-sm:bg-bad-tint/60 max-sm:font-semibold sm:mt-0']" aria-haspopup="dialog" @click="askSignOut"><LogOut class="h-4 w-4 shrink-0" aria-hidden /> {{ t('org.account.signOut') }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
    <AuthSignOutDialog v-model:open="confirming" @done="signedOut" />
    <OrgCreateOrganizerDialog v-if="switcher" v-model:open="creating" @created="created" />
  </div>
</template>
