<script setup lang="ts">
import { FileDown, ShieldCheck, ShieldX } from 'lucide-vue-next'
import type { AuditCategory } from '~/utils/api'

// LykPass admins: everything that happened on the platform, across every organizer and account.
const { t } = useI18n()
useHead(() => ({ title: `${t('adminAudit.title')} · Lykpass` }))
const auth = useAuth()
const localePath = useLocalePath()
const route = useRoute()
const audit = useAudit()
const q = useAuditQuery()
const categories: AuditCategory[] = ['events', 'orders', 'coupons', 'team', 'payouts', 'verification', 'profile', 'account', 'security', 'platform', 'marketing']

// The session lives in the browser: read it there first, and send someone signed out to sign in.
const ready = ref(false)
onMounted(async () => {
  await auth.restore()
  if (!auth.signedIn.value) return navigateTo({ path: localePath('/auth/login'), query: { next: route.fullPath } }, { replace: true })
  ready.value = true
})
const allowed = computed(() => ready.value && auth.isAdmin.value)

const trail = useAuditTrail({ read: audit.platform, query: q.toQuery, enabled: () => allowed.value, watchKey: q.key })
const { entries, days, failed, page, pages, last, turning, open, exporting } = trail
const exportCsv = () => trail.exportCsv('lykpass-platform-activity', [{ head: t('adminAudit.organizer'), cell: (e) => e.organizer_name ?? '' }])
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6 px-4 pb-16 pt-8 sm:px-8">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <p class="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink"><ShieldCheck class="h-4 w-4" aria-hidden /> {{ t('adminAudit.eyebrow') }}</p>
        <h1 class="mt-1 font-display text-3xl font-semibold">{{ t('adminAudit.title') }}</h1>
        <p class="mt-1 max-w-2xl text-mute">{{ t('adminAudit.intro') }}</p>
      </div>
      <UiAppButton v-if="allowed" variant="soft" :disabled="exporting || !entries?.length" @click="exportCsv">
        <FileDown class="h-4 w-4" aria-hidden /> {{ exporting ? t('audit.exporting') : t('audit.export') }}
      </UiAppButton>
    </header>
    <AdminNav v-if="allowed" />

    <div v-if="!ready" class="h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />

    <section v-else-if="!allowed" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-mute"><ShieldX class="h-5 w-5" aria-hidden /></span>
      <h2 class="mt-3 font-display text-lg font-semibold">{{ t('adminAudit.notAdmin.title') }}</h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ t('adminAudit.notAdmin.body') }}</p>
      <UiAppButton class="mt-4" variant="soft" :to="localePath('/')">{{ t('adminAudit.notAdmin.home') }}</UiAppButton>
    </section>

    <template v-else>
      <AuditFilters :categories="categories" />
      <AuditTrail
        :entries="entries" :days="days" :failed="failed" :page="page" :pages="pages" :last="last" :turning="turning" :open="open" :filtered="q.filtered.value" staff
        :empty-title="t('adminAudit.emptyTitle')" :empty-body="t('adminAudit.emptyBody')" :end="t('adminAudit.end')"
        @toggle="trail.toggle" @go="trail.go" @retry="trail.load" @clear="q.clear"
        @person="(id, name) => q.set({ person: id, person_name: name })"
        @organizer="(id, name) => q.set({ organizer: id, organizer_name: name })"
        @subject="(type, id, name) => q.set({ subject_type: type, subject: id, name })"
      />
    </template>
  </div>
</template>
