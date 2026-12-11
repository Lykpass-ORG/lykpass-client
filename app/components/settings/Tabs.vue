<script setup lang="ts">
import { LogIn } from 'lucide-vue-next'
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const localePath = useLocalePath()
// One account behind these tabs, whichever side they are opened from. The buyer's page can be opened signed out.
const auth = useAuth()
const email = computed(() => auth.state.value.user?.email)
const ready = ref(false)
onMounted(async () => { await auth.restore(); ready.value = true })
const signedIn = computed(() => ready.value && auth.signedIn.value)
// The server draws the buyer's page without knowing who is asking: until the browser has looked, nobody is named.
const known = computed(() => props.scope === 'org' || ready.value)
type Tab = 'profile' | 'security' | 'notifications' | 'activity'
// Organizer emails belong to the organizer profile; someone who only joined a team has none to choose.
const { editsProfile } = useOrgRole()
const keys = computed<Tab[]>(() => (props.scope === 'org' && !(auth.state.value.organizer && editsProfile.value) ? ['profile', 'security', 'activity'] : ['profile', 'security', 'notifications', 'activity']))
const tabs = computed(() => keys.value.map((k) => [k, t(`settings.tabs.${k}`)] as const))
// The open tab lives in the address (?tab=security), so a reload, the back button and shared links keep it.
const tab = computed<Tab>({
  get: () => (keys.value.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'profile'),
  set: (k) => { void router.replace({ query: { ...route.query, tab: k === 'profile' ? undefined : k } }) },
})
const list = ref<HTMLElement | null>(null)
/** On a phone the row of tabs can be wider than the screen: a tapped tab that was half hidden slides fully into view. */
const pick = (k: Tab, e: MouseEvent) => { tab.value = k; (e.currentTarget as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }) }
// Opened on a later tab (a link to ?tab=notifications): the row starts with that tab in view.
onMounted(() => { const row = list.value, on = row?.querySelector<HTMLElement>('[aria-selected=true]'); if (row && on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2 })
/** Arrow keys move between tabs, as the tablist pattern expects. */
const onKey = (e: KeyboardEvent) => {
  const i = keys.value.indexOf(tab.value)
  const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? keys.value.length - 1 : -2
  if (to === -2) return
  e.preventDefault()
  const next = keys.value[(to + keys.value.length) % keys.value.length]!
  tab.value = next
  void nextTick(() => list.value?.querySelector<HTMLElement>(`#tab-${next}`)?.focus())
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <header class="mb-6"><h2 class="font-display text-3xl font-semibold">{{ t('settings.tabs.title') }}</h2><p v-if="known" class="mt-1 truncate text-mute" :title="email || undefined">{{ email || t('settings.tabs.yourAccount') }}</p><p v-else class="mt-1 flex h-6 items-center" aria-hidden="true"><span class="h-4 w-48 max-w-full animate-pulse rounded-tag bg-tint" /></p></header>
    <div ref="list" role="tablist" :aria-label="t('settings.tabs.label')" class="hide-scrollbar relative mb-6 inline-flex max-w-full overflow-x-auto overscroll-x-contain rounded-card bg-grp p-1" @keydown="onKey"><button v-for="[k, l] in tabs" :id="`tab-${k}`" :key="k" type="button" role="tab" :aria-selected="tab === k" aria-controls="settings-panel" :tabindex="tab === k ? 0 : -1" class="shrink-0 whitespace-nowrap rounded-ctl px-3 py-2 sm:px-4 text-sm font-semibold max-sm:min-h-11 pointer-coarse:min-h-11 transition-[color,background-color,border-color,opacity,transform]" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="pick(k, $event)">{{ l }}</button></div>
    <div id="settings-panel" role="tabpanel" :aria-labelledby="`tab-${tab}`">
      <template v-if="scope === 'org'">
        <template v-if="tab === 'profile'"><SettingsOrgProfile /><SettingsOrgTeams /></template>
        <SettingsOrgSecurity v-else-if="tab === 'security'" />
        <SettingsActivity v-else-if="tab === 'activity'" />
        <SettingsOrgNotifications v-else />
      </template>
      <template v-else>
        <SettingsActivity v-if="tab === 'activity'" />
        <SettingsNotifications v-else-if="tab === 'notifications'" :scope="scope" />
        <div v-else-if="!ready" class="h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />
        <div v-else-if="!signedIn" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
          <p class="text-sm text-mute">{{ t('settings.tabs.signIn') }}</p>
          <UiAppButton class="mt-4" variant="soft" :to="localePath({ path: '/auth/login', query: { next: route.fullPath } })"><LogIn class="h-4 w-4" aria-hidden /> {{ t('auth.nav.signIn') }}</UiAppButton>
        </div>
        <SettingsOrgProfile v-else-if="tab === 'profile'" personal />
        <SettingsOrgSecurity v-else />
      </template>
    </div>
  </div>
</template>
