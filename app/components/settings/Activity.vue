<script setup lang="ts">
import { CalendarDays, KeyRound, LogIn, ShieldAlert, UserRound } from 'lucide-vue-next'
import { auditPeriods, type AuditPeriod } from '~/composables/useAuditFormat'
import type { AuditCategory } from '~/utils/api'

/**
 * Your own account's activity: sign-ins (and attempts that failed), devices signed out, password and
 * profile changes, events saved, and anything the LykPass support team changed. What you do inside an
 * organizer is in that organizer's Activity log instead.
 * The filters live in this tab, not the address: the address already says which tab is open.
 */
const { t } = useI18n()
const auth = useAuth()
const audit = useAudit()
const f = useAuditFormat()
const localePath = useLocalePath()
const route = useRoute()

const ready = ref(false)
onMounted(async () => { await auth.restore(); ready.value = true })
const signedIn = computed(() => ready.value && auth.signedIn.value)

const category = ref<AuditCategory | ''>('')
const period = ref<AuditPeriod>('any')
const important = ref(false)
const kinds: { key: AuditCategory | ''; icon: Component | null }[] = [{ key: '', icon: null }, { key: 'account', icon: UserRound }, { key: 'security', icon: KeyRound }]
const filtered = computed(() => !!(category.value || period.value !== 'any' || important.value))
const clear = () => { category.value = ''; period.value = 'any'; important.value = false }
const periodOpts = computed(() => auditPeriods.map((p) => ({ value: p, label: t(`audit.periods.${p}`) })))

const trail = useAuditTrail({
  read: audit.mine,
  query: () => ({ category: category.value || undefined, severity: important.value ? 'CRITICAL' : undefined, since: f.since(period.value) }),
  enabled: () => signedIn.value,
  watchKey: () => [category.value, period.value, important.value, auth.state.value.user?.id],
})
const { entries, days, failed, next, loadingMore, open, sentinel } = trail
const chip = 'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition-colors'
</script>

<template>
  <section class="space-y-5">
    <p class="text-mute">{{ t('audit.personal.intro') }}</p>

    <div v-if="!ready" class="h-40 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />

    <!-- The attendee side can be opened signed out; there is no account activity to show then. -->
    <div v-else-if="!signedIn" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
      <p class="text-sm text-mute">{{ t('audit.personal.signIn') }}</p>
      <UiAppButton class="mt-4" variant="soft" :to="localePath({ path: '/auth/login', query: { next: route.fullPath } })"><LogIn class="h-4 w-4" aria-hidden /> {{ t('auth.nav.signIn') }}</UiAppButton>
    </div>

    <template v-else>
      <div class="space-y-3" role="group" :aria-label="t('audit.filters.label')">
        <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" :aria-label="t('audit.filters.kind')">
          <button v-for="k in kinds" :key="k.key" type="button" role="radio" :aria-checked="category === k.key" :class="[chip, category === k.key ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-sep hover:bg-tint']" @click="category = k.key">
            <component :is="k.icon" v-if="k.icon" class="h-4 w-4" aria-hidden /> {{ k.key ? t(`audit.categories.${k.key}`) : t('audit.filters.all') }}
          </button>
        </div>
        <div class="grid gap-2 sm:grid-cols-[1fr_auto]">
          <UiAppSelect v-model="period" :options="periodOpts" :label="t('audit.filters.period')" size="sm" :icon="CalendarDays" />
          <button type="button" role="switch" :aria-checked="important" class="inline-flex items-center justify-center gap-2 rounded-card px-3.5 py-2 text-sm font-semibold ring-1 transition-colors" :class="important ? 'bg-bad-tint text-bad ring-bad/30' : 'bg-surface ring-line hover:bg-tint'" @click="important = !important">
            <ShieldAlert class="h-4 w-4" aria-hidden /> {{ t('audit.filters.important') }}
          </button>
        </div>
      </div>

      <AuditTrail
        v-model:sentinel="sentinel" :entries="entries" :days="days" :failed="failed" :next="next" :loading-more="loadingMore" :open="open" :filtered="filtered" personal
        :empty-title="t('audit.personal.emptyTitle')" :empty-body="t('audit.personal.emptyBody')" :end="t('audit.personal.end')"
        @toggle="trail.toggle" @more="trail.more" @retry="trail.load" @clear="clear"
      />
    </template>
  </section>
</template>
