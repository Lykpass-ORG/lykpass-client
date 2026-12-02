<script setup lang="ts">
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const route = useRoute()
const tab = ref<'profile' | 'security' | 'notifications'>((['profile', 'security', 'notifications'].includes(String(route.query.tab)) ? route.query.tab : 'profile') as 'profile')
const tabs = [['profile', 'Profile'], ['security', 'Security'], ['notifications', 'Notifications']] as const
const a = useAccount(props.scope)
</script>

<template>
  <div class="max-w-3xl">
    <header class="mb-6"><h2 class="font-display text-3xl font-bold tracking-tight">Profile and settings</h2><p class="mt-1 text-mute">{{ a.email || 'Your account' }}</p></header>
    <div role="tablist" aria-label="Settings" class="mb-6 inline-flex rounded-full bg-grp p-1"><button v-for="[k, l] in tabs" :key="k" type="button" role="tab" :aria-selected="tab === k" class="rounded-full px-4 py-2 text-sm font-semibold transition-all" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ l }}</button></div>
    <SettingsProfile v-if="tab === 'profile'" :scope="scope" />
    <SettingsSecurity v-else-if="tab === 'security'" :scope="scope" />
    <SettingsNotifications v-else :scope="scope" />
  </div>
</template>
