<script setup lang="ts">
import { Check, ChevronsUpDown, ExternalLink, LifeBuoy, LogOut, Plus, Settings } from 'lucide-vue-next'
import { homeFor, roleLabel, type OrgRole } from '~/composables/useOrgNav'
import type { ApiWorkspace } from '~/utils/api'
const props = withDefaults(defineProps<{ name?: string; sub?: string; initial?: string; roles?: boolean; switcher?: boolean }>(), { name: undefined, sub: undefined, initial: undefined })
const { t } = useI18n()
const localePath = useLocalePath()
const org = useOrganizer()
const roleList = ['owner', 'manager', 'door'] as const
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 280, estHeight: 420 })
const go = (to: string) => { close(); navigateTo(localePath(to)) }
// The signed-in organizer: brand name first, the person's own name as a fallback.
const auth = useAuth()
const { workspaceName, workspace } = useOrgRole()
// Switching organizers: the ones they own, then the teams they joined, and a way to open another.
const toast = useToast()
const spaces = computed(() => (props.switcher ? auth.state.value.workspaces : []))
const groups = computed(() => [
  { id: 'own', label: t('org.workspace.yourOrganizers'), items: spaces.value.filter((w) => w.is_account_owner) },
  { id: 'teams', label: t('org.workspace.teams'), items: spaces.value.filter((w) => !w.is_account_owner) },
].filter((g) => g.items.length))
const creating = ref(false)
const askCreate = () => { close(); creating.value = true }
const created = () => navigateTo(localePath('/organizer'))
const lower = (w: ApiWorkspace) => w.role.toLowerCase() as OrgRole
const isActive = (w: ApiWorkspace) => workspace.value?.organizer_id === w.organizer_id
const switchTo = (w: ApiWorkspace) => {
  close()
  if (isActive(w)) return
  auth.switchWorkspace(w.organizer_id)
  toast.push(t('org.workspace.switched', { org: w.organizer_name, role: roleLabel(lower(w)) }))
  void navigateTo(localePath(homeFor(lower(w))))
}
const name = computed(() => props.name ?? (workspaceName.value || null) ?? auth.state.value.user?.full_name ?? auth.state.value.user?.email ?? '')
const sub = computed(() => props.sub ?? auth.state.value.user?.email ?? t('org.account.sample'))
// The person's own avatar; sample accounts (name passed in) keep their initial.
const avatar = computed(() => (props.name === undefined ? auth.state.value.user?.avatar : null))
const initial = computed(() => props.initial ?? (name.value.trim().charAt(0).toUpperCase() || 'L'))
// Signing out is confirmed first: one stray tap in this menu shouldn't end the session.
const confirming = ref(false)
const askSignOut = () => { close(); confirming.value = true }
const signedOut = () => navigateTo(localePath('/'))
</script>

<template>
  <div>
    <button ref="trigger" type="button" class="flex h-9 max-w-[13rem] items-center gap-2 rounded-full ring-2 ring-transparent transition-shadow hover:ring-line" :class="switcher ? 'sm:bg-grp sm:pr-2.5' : ''" :aria-label="switcher ? t('org.workspace.menu', { org: name }) : t('org.account.menu')" aria-haspopup="menu" :aria-expanded="open" @click="toggle">
      <UiAvatar :avatar="avatar" :name="initial" class="h-9 w-9 text-sm" />
      <template v-if="switcher"><span class="hidden min-w-0 truncate text-sm font-semibold sm:block">{{ name }}</span><ChevronsUpDown class="hidden h-3.5 w-3.5 shrink-0 text-mute sm:block" aria-hidden /></template>
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="menu" :aria-label="t('org.account.label')" class="pop-panel pointer-events-auto border border-sep bg-surface/95 p-1.5 shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 rounded-t-panel pb-6' : 'rounded-card'" :style="sheet ? undefined : style">
            <div class="flex items-center gap-3 px-3 pb-3 pt-2.5"><UiAvatar :avatar="avatar" :name="initial" class="h-10 w-10" /><span class="min-w-0"><span class="block truncate text-sm font-semibold">{{ name }}</span><span class="block truncate text-xs text-mute">{{ sub }}</span></span></div>
            <div v-if="switcher" class="max-h-[min(22rem,45vh)] overflow-y-auto overscroll-contain border-t border-sep py-1.5">
              <div v-for="g in groups" :key="g.id" role="group" :aria-label="g.label">
              <p class="px-3 pb-1 pt-1.5 text-xs font-semibold text-mute">{{ g.label }}</p>
              <button v-for="w in g.items" :key="w.organizer_id" type="button" role="menuitemradio" :aria-checked="isActive(w)" class="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-tint" @click="switchTo(w)">
                <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold" :class="isActive(w) ? 'bg-pick text-on-pick' : 'bg-tint-2 text-ink'" aria-hidden="true">{{ w.organizer_name.slice(0, 1).toUpperCase() }}</span>
                <span class="min-w-0 flex-1"><span class="block truncate text-sm font-semibold">{{ w.organizer_name }}</span><span class="flex min-w-0 items-center gap-1.5 text-xs text-mute"><UiFlag v-if="w.country" :country="w.country" class="!h-[11px] !w-[15px]" /><span class="truncate">{{ w.is_account_owner ? t('org.workspace.owner') : roleLabel(lower(w)) }}</span></span></span>
                <Check v-if="isActive(w)" class="h-4 w-4 shrink-0 text-brand-ink" aria-hidden />
              </button>
              </div>
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-tint" aria-haspopup="dialog" @click="askCreate">
                <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dashed border-line text-mute" aria-hidden="true"><Plus class="h-4 w-4" /></span>
                {{ t('org.workspace.create.open') }}
              </button>
            </div>
            <div v-if="roles" class="border-t border-sep px-3 py-2.5"><p class="text-xs font-semibold text-mute">{{ t('org.account.previewAs') }}</p><div class="mt-1.5 flex rounded-card bg-tint p-0.5" role="radiogroup" :aria-label="t('org.team.previewRole')"><button v-for="r in roleList" :key="r" type="button" role="radio" :aria-checked="org.role === r" class="flex-1 rounded-tag px-2 py-1.5 text-xs font-semibold capitalize transition-[color,background-color,border-color,opacity,transform]" :class="org.role === r ? 'bg-pick text-on-pick' : 'text-mute hover:text-ink'" @click="org.role = r">{{ t(`org.account.role.${r}`) }}</button></div></div>
            <div class="border-t border-sep px-3 py-2.5 sm:hidden" role="group" :aria-label="t('lang.label')">
              <p class="text-xs font-semibold text-mute">{{ t('lang.label') }}</p>
              <div class="mt-1.5 flex items-center gap-2"><LanguageSwitcher inline class="min-w-0 flex-1" /><ThemeToggle /></div>
            </div>
            <div class="border-t border-sep pt-1.5">
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-tint" @click="go('/organizer/settings')"><Settings class="h-4 w-4 text-mute" aria-hidden /> {{ t('org.nav.settings') }}</button>
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-tint" @click="go('/')"><ExternalLink class="h-4 w-4 text-mute" aria-hidden /> {{ t('org.nav.viewSite') }}</button>
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-tint" @click="go('/support')"><LifeBuoy class="h-4 w-4 text-mute" aria-hidden /> {{ t('org.nav.help') }}</button>
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-bad hover:bg-bad-tint" aria-haspopup="dialog" @click="askSignOut"><LogOut class="h-4 w-4" aria-hidden /> {{ t('org.account.signOut') }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
    <AuthSignOutDialog v-model:open="confirming" @done="signedOut" />
    <OrgCreateOrganizerDialog v-if="switcher" v-model:open="creating" @created="created" />
  </div>
</template>
