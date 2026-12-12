<script setup lang="ts">
import { HandCoins, Scale, ShieldCheck, ShieldX } from 'lucide-vue-next'

// LykPass admins: hold an organizer's payouts and release them, and follow disputed payments.
const { t } = useI18n()
useHead(() => ({ title: `${t('adminPayouts.title')} · Lykpass` }))
const auth = useAuth()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()

// The session lives in the browser: read it there first, and send someone signed out to sign in.
const ready = ref(false)
onMounted(async () => {
  await auth.restore()
  if (!auth.signedIn.value) return navigateTo({ path: localePath('/auth/login'), query: { next: route.fullPath } }, { replace: true })
  ready.value = true
})
const allowed = computed(() => ready.value && auth.isAdmin.value)

type View = 'holds' | 'disputes'
const view = computed<View>({
  get: () => (route.query.tab === 'disputes' ? 'disputes' : 'holds'),
  set: (tab) => void router.replace({ query: tab === 'holds' ? {} : { tab } }),
})
const views = computed(() => [{ id: 'holds' as View, label: t('adminPayouts.tabs.holds'), icon: HandCoins }, { id: 'disputes' as View, label: t('adminPayouts.tabs.disputes'), icon: Scale }])
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6 px-4 pb-16 pt-8 sm:px-8">
    <header class="min-w-0">
      <p class="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink"><ShieldCheck class="h-4 w-4" aria-hidden /> {{ t('adminAudit.eyebrow') }}</p>
      <h1 class="mt-1 font-display text-3xl font-semibold [overflow-wrap:anywhere]">{{ t('adminPayouts.title') }}</h1>
      <p class="mt-1 max-w-2xl text-mute">{{ t('adminPayouts.intro') }}</p>
    </header>

    <div v-if="!ready" class="h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />

    <section v-else-if="!allowed" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-mute"><ShieldX class="h-5 w-5" aria-hidden /></span>
      <h2 class="mt-3 font-display text-lg font-semibold">{{ t('adminAudit.notAdmin.title') }}</h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ t('adminAudit.notAdmin.body') }}</p>
      <UiAppButton class="mt-4" variant="soft" :to="localePath('/')">{{ t('adminAudit.notAdmin.home') }}</UiAppButton>
    </section>

    <template v-else>
      <AdminNav />
      <UiTabs v-model="view" :items="views" :label="t('adminPayouts.tabs.label')" name="admin-payouts" panel="admin-payouts-panel" />
      <div id="admin-payouts-panel" role="tabpanel" :aria-labelledby="`admin-payouts-${view}`">
        <AdminHolds v-if="view === 'holds'" />
        <AdminDisputes v-else />
      </div>
    </template>
  </div>
</template>
