<script setup lang="ts">
import { ArrowLeft, HandCoins, LoaderCircle, Search } from 'lucide-vue-next'
import type { ApiAdminOrganizer, ApiAdminOrganizerMoney, ApiPayoutBalance, HoldReason } from '~/utils/api'

// Find an organizer, see what it is owed, and hold all of it or one event's revenue.
const emit = defineEmits<{ held: [] }>()
const { t, locale } = useI18n()
const admin = useAdminPayouts()
const toast = useToast()
const { confirm } = useConfirm()
const { q, active, results, searching, failed, ask } = useApiSearch<ApiAdminOrganizer>(admin.find, { min: 2 })
const id = useId()
const REASONS: HoldReason[] = ['LISTING_REVIEW', 'FRAUD_SUSPECTED', 'RULES_BREACH', 'PROVIDER_REQUIRED', 'LEGAL']

const chosen = ref<ApiAdminOrganizer | null>(null)
const owed = ref<ApiAdminOrganizerMoney | null>(null)
const unread = ref(false)
const ALL = 'all'
const what = ref(ALL)
const reason = ref<HoldReason | ''>('')
const share = ref(true)
const note = ref('')
const busy = ref(false)

const names = computed(() => new Intl.DisplayNames([locale.value], { type: 'region' }))
const country = (code: string) => names.value.of(code) ?? code
/** What can still be held: everything, or an event that isn't held yet. */
const options = computed(() => [
  ...(owed.value?.held ? [] : [{ value: ALL, label: t('adminPayouts.form.all'), hint: t('adminPayouts.form.allHint') }]),
  ...(owed.value?.events ?? []).filter((e) => !e.held).map((e) => ({ value: e.event_id, label: e.title, hint: `${money(e.amount, e.currency)} · ${fmtDate(e.ends_at, { day: 'numeric', month: 'short', year: 'numeric' })}` })),
])
const reasons = computed(() => REASONS.map((r) => ({ value: r, label: t(`adminPayouts.reasons.${r}`) })))
const sums = (b: ApiPayoutBalance) => ([['available', b.available], ['upcoming', b.upcoming], ['held', b.held], ['disputed', b.disputed], ['inTransit', b.in_transit]] as const).filter(([k, n]) => n || k === 'available')

const read = async () => {
  const organizer = chosen.value
  if (!organizer) return
  unread.value = false
  try {
    const got = await admin.organizer(organizer.id)
    if (chosen.value?.id !== organizer.id) return
    owed.value = got
    // What was chosen may be held by now: never leave something selected that can't be.
    if (!options.value.some((o) => o.value === what.value)) what.value = options.value[0]?.value ?? ALL
  } catch { if (chosen.value?.id === organizer.id) unread.value = true }
}
const choose = (o: ApiAdminOrganizer | null) => {
  chosen.value = o; owed.value = null; what.value = ALL; reason.value = ''; share.value = true; note.value = ''
  void read()
}

const submit = async () => {
  const organizer = chosen.value
  if (!organizer || !reason.value || busy.value) return
  const event = what.value === ALL ? null : what.value
  const label = options.value.find((o) => o.value === what.value)?.label ?? ''
  if (!(await confirm({
    title: t('adminPayouts.confirm.holdTitle', { organizer: organizer.name }),
    body: t('adminPayouts.confirm.holdBody', { what: event ? t('adminPayouts.holds.event', { event: label }) : label }),
    confirmLabel: t('adminPayouts.form.submit'), icon: HandCoins, tone: 'bad',
  }))) return
  busy.value = true
  try {
    await admin.hold(organizer.id, { event_id: event, reason: reason.value, share_reason: share.value, note: note.value.trim() || null })
    toast.push(t('adminPayouts.form.done'))
    choose(null)
    q.value = ''
    emit('held')
  } catch (e) {
    toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
    void read()
  } finally { busy.value = false }
}
</script>

<template>
  <section class="rounded-card bg-surface p-4 ring-1 ring-sep sm:p-5" :aria-labelledby="`${id}-h`">
    <h2 :id="`${id}-h`" class="font-display text-xl font-semibold">{{ t('adminPayouts.find.title') }}</h2>

    <template v-if="!chosen">
      <label :for="`${id}-q`" class="mt-3 block text-sm font-medium">{{ t('adminPayouts.find.label') }}</label>
      <div class="relative mt-1.5">
        <component :is="searching ? LoaderCircle : Search" class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" :class="searching ? 'animate-spin motion-reduce:animate-none' : ''" aria-hidden />
        <input :id="`${id}-q`" v-model="q" type="search" autocomplete="off" maxlength="160" class="field-draw w-full rounded-ctl border border-line bg-surface py-3 pl-10 pr-3.5 hover:border-mute/40 focus:outline-none" @keydown.enter.prevent="ask">
      </div>
      <p v-if="failed" class="mt-3 text-sm text-bad" role="alert">{{ t('adminPayouts.loadError') }}</p>
      <p v-else-if="active && results && !results.length && !searching" class="mt-3 text-sm text-mute [overflow-wrap:anywhere]" role="status">{{ t('adminPayouts.find.none', { q }) }}</p>
      <ul v-else-if="active && results?.length" class="mt-3 divide-y divide-sep border-y border-sep transition-opacity" :class="searching ? 'opacity-50' : ''">
        <li v-for="o in results" :key="o.id">
          <button type="button" class="flex min-h-11 w-full items-center gap-3 py-2.5 text-left hover:bg-tint sm:px-2" @click="choose(o)">
            <span class="min-w-0 flex-1">
              <span class="block truncate font-semibold">{{ o.name }}</span>
              <span class="block truncate text-sm text-mute">{{ o.owner_email }}</span>
              <span class="block truncate text-sm text-mute">{{ country(o.country) }}{{ o.legal_name ? ` · ${o.legal_name}` : '' }}</span>
            </span>
            <span v-if="o.closed || o.held" class="shrink-0 rounded-tag px-2.5 py-1 text-xs font-semibold" :class="o.closed ? 'bg-line text-mute' : 'bg-warn-tint text-warn'">{{ t(o.closed ? 'adminPayouts.find.closed' : 'adminPayouts.find.held') }}</span>
          </button>
        </li>
      </ul>
    </template>

    <template v-else>
      <button type="button" class="mt-1 inline-flex min-h-11 items-center gap-1.5 text-left text-sm font-semibold text-mute hover:text-ink" @click="choose(null)"><ArrowLeft class="h-4 w-4 shrink-0" aria-hidden /> {{ t('adminPayouts.find.back') }}</button>
      <p class="text-lg font-semibold [overflow-wrap:anywhere]">{{ chosen.name }}</p>
      <p class="text-sm text-mute [overflow-wrap:anywhere]">{{ chosen.owner_email }} · {{ country(chosen.country) }}</p>

      <div v-if="unread" class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-mute" role="alert">{{ t('adminPayouts.loadError') }}</p>
        <UiAppButton variant="soft" @click="read">{{ t('adminPayouts.retry') }}</UiAppButton>
      </div>
      <div v-else-if="!owed" class="mt-4 h-24 animate-pulse rounded-ctl bg-canvas" aria-busy="true" :aria-label="t('common.loading')" />

      <template v-else>
        <p v-if="!owed.balances.length" class="mt-4 text-sm text-mute">{{ t('adminPayouts.money.none') }}</p>
        <div v-for="b in owed.balances" :key="`${b.country}-${b.currency}`" class="mt-4 border-t border-sep pt-3">
          <p class="text-sm font-semibold">{{ country(b.country) }} · {{ b.currency }}</p>
          <dl class="mt-1 flex flex-wrap gap-x-6 gap-y-2">
            <div v-for="[key, amount] in sums(b)" :key="key" class="min-w-0"><dt class="text-xs text-mute">{{ t(`adminPayouts.money.${key}`) }}</dt><dd class="font-semibold tabular-nums">{{ money(amount, b.currency) }}</dd></div>
          </dl>
        </div>

        <p v-if="!options.length" class="mt-5 text-sm font-semibold">{{ t('adminPayouts.form.allHeld') }}</p>
        <form v-else class="mt-5 space-y-4 border-t border-sep pt-5" @submit.prevent="submit">
          <div>
            <p class="mb-1.5 text-sm font-medium" aria-hidden="true">{{ t('adminPayouts.form.what') }}</p>
            <UiAppSelect v-model="what" :options="options" :label="t('adminPayouts.form.what')" />
          </div>
          <div>
            <p class="mb-1.5 text-sm font-medium" aria-hidden="true">{{ t('adminPayouts.form.reason') }}</p>
            <UiAppSelect v-model="reason" :options="reasons" :label="t('adminPayouts.form.reason')" :placeholder="t('adminPayouts.form.pickReason')" />
          </div>
          <label class="flex cursor-pointer items-start gap-3 text-sm">
            <input v-model="share" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]">
            <span class="min-w-0"><span class="block font-medium">{{ t('adminPayouts.form.share') }}</span><span class="block text-mute">{{ t('adminPayouts.form.shareHint') }}</span></span>
          </label>
          <div>
            <label :for="`${id}-n`" class="text-sm font-medium">{{ t('adminPayouts.form.note') }} <span class="font-normal text-mute">{{ t('auth.optional') }}</span></label>
            <textarea :id="`${id}-n`" v-model="note" rows="3" maxlength="1000" :aria-describedby="`${id}-nh`" class="field-draw mt-1.5 block w-full rounded-ctl border border-line bg-surface px-3.5 py-3 hover:border-mute/40 focus:outline-none" />
            <p :id="`${id}-nh`" class="mt-1 text-sm text-mute">{{ t('adminPayouts.form.noteHint') }}</p>
          </div>
          <UiAppButton type="submit" :disabled="!reason || busy" class="max-sm:w-full">{{ t(busy ? 'adminPayouts.form.busy' : 'adminPayouts.form.submit') }}</UiAppButton>
        </form>
      </template>
    </template>
  </section>
</template>
