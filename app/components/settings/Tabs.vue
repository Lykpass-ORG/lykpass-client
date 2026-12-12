<script setup lang="ts">
import { Bell, History, LogIn, ShieldCheck, UserRound } from 'lucide-vue-next'
const props = defineProps<{ scope: 'org' | 'attendee' }>()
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
const icons = { profile: UserRound, security: ShieldCheck, notifications: Bell, activity: History }
const tabs = computed(() => keys.value.map((k) => ({ id: k, label: t(`settings.tabs.${k}`), icon: icons[k] })))
// The open tab lives in the address (?tab=security), so a reload, the back button and shared links keep it.
const tab = computed<Tab>({
  get: () => (keys.value.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'profile'),
  set: (k) => { void router.replace({ query: { ...route.query, tab: k === 'profile' ? undefined : k } }) },
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <header class="mb-6"><h2 class="font-display text-3xl font-semibold">{{ t('settings.tabs.title') }}</h2><p v-if="known" class="mt-1 truncate text-mute" :title="email || undefined">{{ email || t('settings.tabs.yourAccount') }}</p><p v-else class="mt-1 flex h-6 items-center" aria-hidden="true"><span class="h-4 w-48 max-w-full animate-pulse rounded-tag bg-tint" /></p></header>
    <UiTabs v-model="tab" class="mb-6" :items="tabs" :label="t('settings.tabs.label')" name="tab" panel="settings-panel" />
    <div id="settings-panel" role="tabpanel" :aria-labelledby="`tab-${tab}`">
      <template v-if="scope === 'org'">
        <template v-if="tab === 'profile'"><SettingsOrgProfile /><SettingsOrgTeams /></template>
        <SettingsOrgSecurity v-else-if="tab === 'security'" />
        <SettingsActivity v-else-if="tab === 'activity'" />
        <SettingsOrgNotifications v-else />
      </template>
      <template v-else>
        <SettingsActivity v-if="tab === 'activity'" />
        <div v-else-if="!ready" class="h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />
        <div v-else-if="!signedIn" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
          <p class="text-sm text-mute">{{ t('settings.tabs.signIn') }}</p>
          <UiAppButton class="mt-4" variant="soft" :to="localePath({ path: '/auth/login', query: { next: route.fullPath } })"><LogIn class="h-4 w-4" aria-hidden /> {{ t('auth.nav.signIn') }}</UiAppButton>
        </div>
        <SettingsOrgProfile v-else-if="tab === 'profile'" personal />
        <SettingsNotifications v-else-if="tab === 'notifications'" />
        <SettingsOrgSecurity v-else />
      </template>
    </div>
  </div>
</template>
