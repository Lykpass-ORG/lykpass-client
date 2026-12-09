<script setup lang="ts">
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const route = useRoute()
const tab = ref<'profile' | 'security' | 'notifications'>((['profile', 'security', 'notifications'].includes(String(route.query.tab)) ? route.query.tab : 'profile') as 'profile')
const { t } = useI18n()
const tabs = computed(() => (['profile', 'security', 'notifications'] as const).map((k) => [k, t(`settings.tabs.${k}`)] as const))
const a = useAccount(props.scope)
// Organizers have a real account behind these tabs; the attendee side is still the prototype.
const auth = useAuth()
const email = computed(() => (props.scope === 'org' ? auth.state.value.user?.email : a.value.email))
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <header class="mb-6"><h2 class="font-display text-3xl font-bold tracking-tight">{{ t('settings.tabs.title') }}</h2><p class="mt-1 truncate text-mute" :title="email || undefined">{{ email || t('settings.tabs.yourAccount') }}</p></header>
    <div role="tablist" :aria-label="t('settings.tabs.label')" class="mb-6 inline-flex max-w-full overflow-x-auto rounded-full bg-grp p-1"><button v-for="[k, l] in tabs" :key="k" type="button" role="tab" :aria-selected="tab === k" class="shrink-0 whitespace-nowrap rounded-full px-3 py-2 sm:px-4 text-sm font-semibold transition-all" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ l }}</button></div>
    <template v-if="scope === 'org'">
      <SettingsOrgProfile v-if="tab === 'profile'" />
      <SettingsOrgSecurity v-else-if="tab === 'security'" />
      <SettingsOrgNotifications v-else />
    </template>
    <template v-else>
      <SettingsProfile v-if="tab === 'profile'" :scope="scope" />
      <SettingsSecurity v-else-if="tab === 'security'" :scope="scope" />
      <SettingsNotifications v-else :scope="scope" />
    </template>
  </div>
</template>
