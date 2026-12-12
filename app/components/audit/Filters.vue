<script setup lang="ts">
import { BadgeCheck, Building2, CalendarDays, History, KeyRound, Megaphone, Settings2, Ticket, TicketPercent, ShieldAlert, UserRound, UsersRound, Wallet, X } from 'lucide-vue-next'
import { auditPeriods } from '~/composables/useAuditFormat'
import type { AuditCategory } from '~/utils/api'

/**
 * The filters above an audit trail: what kind, who, when, only what matters most, and chips for
 * anything narrowed from an entry (one person, one organizer, one thing's story). With `people`, "who"
 * is a list to pick from; without it, a person is chosen from an entry and shown as a chip.
 */
const props = defineProps<{ categories: AuditCategory[]; people?: { value: string; label: string }[] }>()
const { t } = useI18n()
const q = useAuditQuery()
const icons: Record<AuditCategory, Component> = { events: CalendarDays, orders: Ticket, coupons: TicketPercent, team: UsersRound, payouts: Wallet, verification: BadgeCheck, profile: Building2, account: UserRound, security: KeyRound, platform: Settings2, marketing: Megaphone }
const periodOpts = computed(() => auditPeriods.map((p) => ({ value: p, label: t(`audit.periods.${p}`) })))
const personOpts = computed(() => [{ value: '', label: t('audit.filters.anyone') }, ...(props.people ?? [])])
interface Chip { id: string; icon: Component; label: string; clear: Record<string, null> }
const chips = computed(() => {
  const out: Chip[] = []
  if (q.organizer.value) out.push({ id: 'org', icon: Building2, label: q.organizerName.value || '…', clear: { organizer: null, organizer_name: null } })
  if (!props.people && q.person.value) out.push({ id: 'person', icon: UserRound, label: q.personName.value || '…', clear: { person: null, person_name: null } })
  if (q.subject.value) out.push({ id: 'subject', icon: History, label: t('audit.filters.event', { name: q.subjectName.value || '…' }), clear: { subject: null, subject_type: null, name: null } })
  return out
})
const chipBase = 'inline-flex shrink-0 items-center gap-1.5 rounded-ctl px-3.5 py-2 max-sm:min-h-11 text-sm font-semibold ring-1 transition-colors'
</script>

<template>
  <section class="space-y-3" :aria-label="t('audit.filters.label')">
    <UiScrollRow class="-mx-1 flex gap-2 px-1 py-0.5" role="radiogroup" :aria-label="t('audit.filters.kind')">
      <button type="button" role="radio" :aria-checked="!q.category.value" :class="[chipBase, !q.category.value ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-sep hover:bg-tint']" @click="q.set({ category: null })">{{ t('audit.filters.all') }}</button>
      <button v-for="c in categories" :key="c" type="button" role="radio" :aria-checked="q.category.value === c" :class="[chipBase, q.category.value === c ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-sep hover:bg-tint']" @click="q.set({ category: c })">
        <component :is="icons[c]" class="h-4 w-4" aria-hidden /> {{ t(`audit.categories.${c}`) }}
      </button>
    </UiScrollRow>
    <div class="grid gap-2" :class="people ? 'sm:grid-cols-[1fr_1fr_auto]' : 'sm:grid-cols-[1fr_auto]'">
      <UiAppSelect v-if="people" :model-value="q.person.value" :options="personOpts" :label="t('audit.filters.person')" size="sm" :icon="UserRound" @update:model-value="(v: string) => q.set({ person: v || null })" />
      <UiAppSelect :model-value="q.period.value" :options="periodOpts" :label="t('audit.filters.period')" size="sm" :icon="CalendarDays" @update:model-value="(v: string) => q.set({ period: v })" />
      <button type="button" role="switch" :aria-checked="q.important.value" class="inline-flex items-center justify-center gap-2 rounded-card px-3.5 py-2 text-sm font-semibold ring-1 transition-colors" :class="q.important.value ? 'bg-bad-tint text-bad ring-bad/30' : 'bg-surface ring-line hover:bg-tint'" @click="q.set({ important: q.important.value ? null : '1' })">
        <ShieldAlert class="h-4 w-4" aria-hidden /> {{ t('audit.filters.important') }}
      </button>
    </div>
    <div v-if="q.filtered.value" class="flex flex-wrap items-center gap-2">
      <span v-for="c in chips" :key="c.id" class="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-tint py-1.5 pl-3 pr-1.5 text-sm font-semibold">
        <component :is="c.icon" class="h-4 w-4 shrink-0 text-mute" aria-hidden />
        <span class="truncate">{{ c.label }}</span>
        <button type="button" class="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-tint-2" :aria-label="t('audit.filters.remove', { name: c.label })" @click="q.set(c.clear)"><X class="h-3.5 w-3.5" aria-hidden /></button>
      </span>
      <button type="button" class="rounded-full px-3 py-1.5 text-sm font-semibold text-brand-ink hover:bg-tint" @click="q.clear">{{ t('audit.filters.clear') }}</button>
    </div>
  </section>
</template>
