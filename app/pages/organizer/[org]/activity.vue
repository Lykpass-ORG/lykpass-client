<script setup lang="ts">
import { FileDown, History } from 'lucide-vue-next'
import type { AuditCategory } from '~/utils/api'

// The organizer's activity log: everything anyone did here, newest first, written for people.
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.activity')} · Lykpass` }))
const audit = useAudit()
const q = useAuditQuery()
const { workspace, workspaceName, can } = useOrgRole()
const allowed = computed(() => can('audit.view'))
const categories: AuditCategory[] = ['events', 'orders', 'coupons', 'team', 'payouts', 'verification', 'profile', 'marketing']

const trail = useAuditTrail({
  read: audit.page,
  query: q.toQuery,
  enabled: () => allowed.value,
  watchKey: () => [workspace.value?.organizer_id, q.key()],
})
const { entries, seen, days, failed, page, pages, last, turning, open, exporting } = trail

// Everyone seen in the log so far, for the "Who" filter: people who have left the team included.
const people = ref(new Map<string, string>())
watch(seen, (list) => {
  const seen = new Map(people.value)
  for (const e of list ?? []) if (e.actor.type === 'USER' && e.actor.id && !seen.has(e.actor.id)) seen.set(e.actor.id, e.actor.is_you ? `${e.actor.name} (${t('audit.you')})` : e.actor.name)
  if (seen.size !== people.value.size) people.value = seen
})
watch(() => workspace.value?.organizer_id, () => { people.value = new Map() }) // another organizer, other people
const personOpts = computed(() => [...people.value].map(([value, label]) => ({ value, label })))
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h2 class="font-display text-3xl font-semibold">{{ t('org.nav.activity') }}</h2>
        <p class="mt-1 max-w-2xl text-mute">{{ t('audit.intro', { org: workspaceName }) }}</p>
      </div>
      <UiAppButton v-if="allowed" variant="soft" :disabled="exporting || !entries?.length" @click="trail.exportCsv('lykpass-activity')">
        <FileDown class="h-4 w-4" aria-hidden /> {{ exporting ? t('audit.exporting') : t('audit.export') }}
      </UiAppButton>
    </header>

    <!-- Managers and door staff: the log shows who did what to money and access, so owners keep it. -->
    <section v-if="!allowed" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-mute"><History class="h-5 w-5" aria-hidden /></span>
      <h3 class="mt-3 font-display text-lg font-semibold">{{ t('audit.ownerOnly.title') }}</h3>
      <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ t('audit.ownerOnly.body', { org: workspaceName }) }}</p>
    </section>

    <template v-else>
      <AuditFilters :categories="categories" :people="personOpts" />
      <AuditTrail
        :entries="entries" :days="days" :failed="failed" :page="page" :pages="pages" :last="last" :turning="turning" :open="open" :filtered="q.filtered.value"
        :empty-title="t('audit.emptyTitle')" :empty-body="t('audit.emptyBody')" :end="t('audit.end')"
        @toggle="trail.toggle" @go="trail.go" @retry="trail.load" @clear="q.clear"
        @subject="(type, id, name) => q.set({ subject_type: type, subject: id, name })"
      />
    </template>
  </div>
</template>
