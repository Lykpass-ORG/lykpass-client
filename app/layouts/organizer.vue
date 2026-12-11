<script setup lang="ts">
import { Menu, Search } from 'lucide-vue-next'
import { homeFor, orgTitleFor, routeAllowed, roleLabel, splitOrgPath } from '~/composables/useOrgNav'
const { t } = useI18n()
const localePath = useLocalePath()
const orgPath = useOrgPath()
const route = useRoute()
const drawer = useState('org-drawer', () => false)
const boris = useBorisOpen()
const palette = ref(false)
const isMac = ref(true)
onMounted(() => {
  isMac.value = /Mac|iPhone|iPad/.test(navigator.platform)
  const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.value = !palette.value } }
  document.addEventListener('keydown', k)
  onBeforeUnmount(() => document.removeEventListener('keydown', k))
})
const toast = useToast()
const { role, own } = useOrgRole()
const auth = useAuth()
// The dashboard is for signed-in people only. If the session ends while it is open (signed out in
// another tab, expired, revoked from another device), leave at once and come back here after signing in.
watch(() => auth.signedIn.value, (ok) => {
  if (ok || auth.leaving.value || !import.meta.client) return
  void navigateTo({ path: localePath('/auth/login'), query: { as: 'organizer', next: route.fullPath } }, { replace: true })
})
// Removed from the last team while working: there is nothing left here to open.
watch(() => auth.hasWorkspace.value, (has) => { if (!has && auth.signedIn.value && import.meta.client) void navigateTo(localePath('/'), { replace: true }) })
// Removed from the team open in this tab (or it was deleted) while others remain: move to one still theirs.
watch(() => auth.state.value.workspaces, (list) => {
  const open = splitOrgPath(route.path).org
  if (!import.meta.client || !open || !list.length || list.some((w) => w.organizer_id === open)) return
  const next = auth.activeWorkspace.value
  if (!next) return
  toast.push(t('org.workspace.noAccess'), { tone: 'warn' })
  void navigateTo(orgPath('/organizer', next.organizer_id), { replace: true })
})
const title = computed(() => orgTitleFor(route.path))
// Roles are enforced on the way in: a door-staff member who opens a manager page lands back at check-in, with a reason.
watch([() => route.path, role], () => { if (import.meta.client && !routeAllowed(route.path, role.value)) { toast.push(t('org.layout.roleBlocked', { role: roleLabel(role.value) }), { tone: 'warn' }); navigateTo(orgPath(homeFor(role.value))) } }, { immediate: true })
</script>

<template>
  <div class="org-shell flex overflow-hidden bg-paper text-ink">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-ctl focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ t('common.skipToContent') }}</a>
    <OrgSidebar :role="role" :chip="t('org.layout.chip')" />
    <div class="relative min-w-0 flex-1 overflow-y-auto">
      <OrgNetworkBanner />
      <header class="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-sep bg-paper/95 px-2.5 backdrop-blur sm:px-6 lg:px-8">
        <div class="flex min-w-0 flex-1 items-center gap-2 md:flex-none xl:flex-1">
          <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ink/80 hover:bg-tint active:bg-tint lg:hidden" :aria-label="t('org.layout.openSidebar')" @click="drawer = true"><Menu class="h-5 w-5" aria-hidden /></button>
          <!-- Only where the bar has room for it beside the search: on phones and tablets it would be cut to a letter or two. -->
          <h1 class="truncate font-sans text-base font-medium max-xl:sr-only">{{ title }}</h1>
        </div>
        <button type="button" class="hidden w-full max-w-sm items-center gap-2.5 rounded-ctl bg-grp py-2 pl-3.5 pr-2 text-left text-sm text-mute transition-colors hover:bg-tint-2 md:flex" aria-haspopup="dialog" :aria-keyshortcuts="isMac ? 'Meta+K' : 'Control+K'" @click="palette = true">
          <Search class="h-4 w-4 shrink-0" aria-hidden /><span class="flex-1 truncate">{{ t('org.layout.searchOrAsk') }}</span><kbd class="rounded-tag bg-surface px-1.5 py-0.5 font-mono text-[0.7rem] ring-1 ring-sep">{{ isMac ? '⌘K' : t('org.layout.ctrlK') }}</kbd>
        </button>
        <div class="flex shrink-0 items-center justify-end gap-1 sm:flex-1">
          <button type="button" class="grid h-10 w-10 place-items-center rounded-full text-ink/75 hover:bg-tint active:bg-tint md:hidden" :aria-label="t('org.layout.search')" aria-haspopup="dialog" @click="palette = true"><Search class="h-[1.15rem] w-[1.15rem]" aria-hidden /></button>
          <button type="button" class="grid h-10 w-10 place-items-center rounded-full hover:bg-tint active:bg-tint sm:h-9 sm:w-9" :aria-label="t('org.boris.ask')" aria-haspopup="dialog" :title="t('org.boris.ask')" @click="boris = true"><BrandBoris :size="24" /></button>
          <!-- On phones, language and theme live in the account menu so the bar fits a 320px screen. -->
          <LanguageSwitcher compact class="max-sm:hidden" />
          <ThemeToggle class="!h-9 !w-9 max-sm:hidden" />
          <OrgNotificationsPopover button-class="h-10 w-10 sm:h-9 sm:w-9" />
          <span class="mx-1.5 h-5 w-px bg-sep max-sm:hidden" aria-hidden="true" />
          <OrgAccountMenu :roles="own" switcher />
        </div>
      </header>
      <!-- Keyed by organizer: switching remounts the page, so everything on it is read again for the new one. -->
      <main id="main" :key="auth.activeWorkspace.value?.organizer_id ?? 'none'" class="mx-auto max-w-[78rem] p-4 pb-28 sm:p-6 lg:p-8"><slot /></main>
    </div>
    <OrgCommandPalette v-model="palette" :role="role" />
    <OrgBorisSheet />
    <OrgToaster />
    <UiConfirmHost />
    <OrgStepUpDialog />
    <OrgIdleDialog />
  </div>
</template>
