<script setup lang="ts">
import { Lock } from 'lucide-vue-next'
/**
 * The organizer being worked in, as its team sees it: logo, names and website, nothing to click or type.
 * The rest of the profile (account type, country, phone, registration number) is the account owner's, and
 * the API doesn't send it to anyone else.
 */
const { t } = useI18n()
const { workspace } = useOrgRole()
const rows = computed(() => {
  const w = workspace.value
  if (!w) return []
  return [
    { key: 'name', label: w.legal_name ? t('auth.onboarding.details.brand') : t('auth.onboarding.details.name'), value: w.organizer_name },
    { key: 'legal', label: t('auth.onboarding.details.legal'), value: w.legal_name },
    { key: 'site', label: t('auth.onboarding.details.website'), value: w.website },
  ].filter((r) => !!r.value)
})
</script>

<template>
  <section v-if="workspace" aria-labelledby="sd-h">
    <h3 id="sd-h" class="font-display text-xl font-semibold">{{ t('settings.org.organizer.title') }}</h3>
    <p class="mt-0.5 text-sm text-mute">{{ t('settings.org.organizer.readOnly') }}</p>
    <UiOrgMark :src="workspace.logo_url" :name="workspace.organizer_name" class="mt-4 h-16 w-16 rounded-2xl text-2xl sm:h-20 sm:w-20" />
    <dl class="mt-4 grid gap-4 sm:grid-cols-2">
      <div v-for="r in rows" :key="r.key" class="min-w-0">
        <dt class="text-sm font-semibold">{{ r.label }}</dt>
        <dd class="mt-1.5 flex min-h-12 items-center gap-3 rounded-card border border-line bg-tint px-4 py-3 text-mute"><span class="min-w-0 flex-1 text-ink [overflow-wrap:anywhere]">{{ r.value }}</span><Lock class="h-4 w-4 shrink-0" aria-hidden /></dd>
      </div>
    </dl>
  </section>
</template>
