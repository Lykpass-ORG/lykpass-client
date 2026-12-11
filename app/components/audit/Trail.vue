<script setup lang="ts">
import { History, RefreshCw } from 'lucide-vue-next'
import { AUDIT_PER_PAGE } from '~/composables/useAuditTrail'
import type { ApiAuditEntry } from '~/utils/api'

/** An audit trail's body: loading, failure, empty, or one page of entries grouped by day, with the pages under it. */
const props = defineProps<{
  entries: ApiAuditEntry[] | null
  days: { key: string; title: string; items: ApiAuditEntry[] }[]
  failed: boolean
  page: number
  pages: number
  last: boolean
  turning: boolean
  open: Set<string>
  filtered: boolean
  staff?: boolean
  personal?: boolean
  emptyTitle: string
  emptyBody: string
  end: string
}>()
const emit = defineEmits<{
  toggle: [id: string]
  go: [page: number]
  retry: []
  clear: []
  person: [id: string, name: string]
  organizer: [id: string, name: string]
  subject: [type: string, id: string, label: string]
}>()
const { t } = useI18n()
const top = `trail-${useId()}`
// After the reader turns a page (once it has arrived), bring the top of the list back into view.
let turned = false
const turn = (n: number) => { turned = true; emit('go', n) }
watch(() => props.page, () => {
  if (!turned) return
  turned = false
  nextTick(() => document.getElementById(top)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
})
watch(() => props.turning, (busy) => { if (!busy) nextTick(() => { turned = false }) }) // that page never came
</script>

<template>
  <div v-if="failed" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 text-sm ring-1 ring-sep" role="alert">
    <span>{{ t('audit.loadError') }}</span>
    <UiAppButton variant="soft" @click="emit('retry')"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('audit.retry') }}</UiAppButton>
  </div>

  <!-- Loading: the shape of what's coming. -->
  <ul v-else-if="!entries" class="overflow-hidden rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')">
    <li v-for="i in 6" :key="i" class="flex items-start gap-3 px-4 py-4" :class="i > 1 ? 'border-t border-sep' : ''">
      <span class="h-10 w-10 shrink-0 animate-pulse rounded-full bg-line" />
      <span class="flex-1 space-y-2"><span class="block h-4 w-3/4 animate-pulse rounded bg-line" /><span class="block h-3 w-40 animate-pulse rounded bg-line" /></span>
    </li>
  </ul>

  <section v-else-if="!entries.length" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
    <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-mute"><History class="h-5 w-5" aria-hidden /></span>
    <h3 class="mt-3 font-display text-lg font-semibold">{{ filtered ? t('audit.noMatchTitle') : emptyTitle }}</h3>
    <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ filtered ? t('audit.noMatchBody') : emptyBody }}</p>
    <UiAppButton v-if="filtered" class="mt-4" variant="soft" @click="emit('clear')">{{ t('audit.filters.clear') }}</UiAppButton>
  </section>

  <div v-else :id="top" class="scroll-mt-24 space-y-6 transition-opacity duration-200" :class="turning ? 'opacity-60' : ''" :aria-busy="turning || undefined">
    <section v-for="d in days" :key="d.key" :aria-labelledby="`day-${d.key}`">
      <h3 :id="`day-${d.key}`" class="sticky top-0 z-[1] -mx-1 mb-2 bg-paper/90 px-1 py-1.5 text-sm font-semibold text-mute backdrop-blur">{{ d.title }}</h3>
      <ol class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
        <li v-for="(e, i) in d.items" :key="e.id" :class="i ? 'border-t border-sep' : ''">
          <AuditEntry :entry="e" :open="open.has(e.id)" :staff="staff" :personal="personal" @toggle="emit('toggle', e.id)" @person="(id, n) => emit('person', id, n)" @organizer="(id, n) => emit('organizer', id, n)" @subject="(ty, id, l) => emit('subject', ty, id, l)" />
        </li>
      </ol>
    </section>

    <UiPager :model-value="page" :pages="pages" :per-page="AUDIT_PER_PAGE" :count="entries.length" :busy="turning" @update:model-value="turn" />
    <p v-if="last" class="text-center text-sm text-mute">{{ end }}</p>
  </div>
</template>
