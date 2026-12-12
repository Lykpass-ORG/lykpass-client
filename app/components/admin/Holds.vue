<script setup lang="ts">
import { LockOpen, RefreshCw } from 'lucide-vue-next'
import type { ApiAdminHold } from '~/utils/api'

// Holding payouts, and every hold: those in force, and those released.
const { t } = useI18n()
const admin = useAdminPayouts()
const toast = useToast()
const { confirm } = useConfirm()
type Show = 'inForce' | 'released'
const show = ref<Show>('inForce')
const views = computed(() => (['inForce', 'released'] as Show[]).map((v) => ({ id: v, label: t(`adminPayouts.holds.${v}`) })))
const list = useCursorPages<ApiAdminHold>((cursor) => admin.holds(show.value === 'released', cursor))
const { items, page, pages, failed, turning } = list
watch(show, () => void list.load())
onMounted(() => void list.load())
/** One was just placed: show it. */
const placed = () => { if (show.value === 'inForce') void list.load({ quiet: true }); else show.value = 'inForce' }

const busy = ref('')
const day = (d: string) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' })
const release = async (h: ApiAdminHold) => {
  if (busy.value || !(await confirm({ title: t('adminPayouts.confirm.releaseTitle'), body: t('adminPayouts.confirm.releaseBody', { organizer: h.organizer_name }), confirmLabel: t('adminPayouts.confirm.release'), icon: LockOpen }))) return
  busy.value = h.id
  try {
    await admin.release(h.id)
    toast.push(t('adminPayouts.confirm.released'))
  } catch (e) {
    toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
  } finally { busy.value = '' }
  await list.refresh() // also after a failure: someone else may have released it
}
</script>

<template>
  <div class="space-y-8">
    <AdminHoldForm @held="placed" />

    <section id="admin-holds" aria-labelledby="admin-holds-h" :aria-busy="!items && !failed">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="admin-holds-h" class="font-display text-xl font-semibold">{{ t('adminPayouts.holds.title') }}</h2>
        <UiTabs v-model="show" :items="views" :label="t('adminPayouts.holds.show')" name="holds-show" kind="choice" size="sm" />
      </div>
      <div v-if="failed" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 ring-1 ring-sep">
        <p class="text-sm text-mute" role="alert">{{ t('adminPayouts.loadError') }}</p>
        <UiAppButton variant="soft" @click="list.load()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('adminPayouts.retry') }}</UiAppButton>
      </div>
      <div v-else-if="!items" class="h-28 animate-pulse rounded-card bg-surface ring-1 ring-sep" />
      <p v-else-if="!items.length" class="rounded-card bg-surface p-4 text-sm text-mute ring-1 ring-sep sm:p-5">{{ t(show === 'released' ? 'adminPayouts.holds.emptyReleased' : 'adminPayouts.holds.empty') }}</p>
      <template v-else>
        <ul class="divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="h in items" :key="h.id" class="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
            <div class="min-w-0 flex-1 basis-60 text-sm [overflow-wrap:anywhere]">
              <p class="text-base font-semibold">{{ h.organizer_name }}</p>
              <p>{{ h.event_id ? t('adminPayouts.holds.event', { event: h.event_title ?? '' }) : t('adminPayouts.holds.everything') }} · {{ t(`adminPayouts.reasons.${h.reason}`) }}</p>
              <p v-if="!h.share_reason" class="text-warn">{{ t('adminPayouts.holds.secret') }}</p>
              <p v-if="h.note" class="mt-1.5 whitespace-pre-line">{{ t('adminPayouts.holds.note', { note: h.note }) }}</p>
              <p class="mt-1.5 text-mute">{{ t('adminPayouts.holds.by', { date: day(h.held_at), who: h.held_by ?? t('adminPayouts.holds.someone') }) }}</p>
              <p v-if="h.released_at" class="text-mute">{{ t('adminPayouts.holds.releasedBy', { date: day(h.released_at), who: h.released_by ?? t('adminPayouts.holds.someone') }) }}</p>
            </div>
            <UiAppButton v-if="!h.released_at" variant="soft" :disabled="!!busy" @click="release(h)"><LockOpen class="h-4 w-4" aria-hidden /> {{ t('adminPayouts.confirm.release') }}</UiAppButton>
          </li>
        </ul>
        <UiPager :model-value="page" :pages="pages" :per-page="ADMIN_PAYOUTS_PER_PAGE" :count="items.length" :busy="turning" scroll-to="admin-holds" @update:model-value="list.go" />
      </template>
    </section>
  </div>
</template>
