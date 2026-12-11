<script setup lang="ts">
import { Gift, Plus, Ticket, Trash2 } from 'lucide-vue-next'
import type { Category, TierPreset } from '~/types'
import type { DraftTier } from '~/composables/useCopilot'
/**
 * The tickets of an event being created. It starts with the one question that decides everything
 * else, "free or paid?", and answers it with a first ticket already filled in, so the easy path is
 * a name, a price and a number. More tickets come from the quick-add row; removing one asks first.
 */
const tiers = defineModel<DraftTier[]>({ required: true })
/** What was chosen for the event as a whole. Null until chosen (or worked out from tickets that already exist). */
const mode = defineModel<'free' | 'paid' | null>('mode', { required: true })
const props = defineProps<{ category: Category; touched?: boolean; limit?: number; /** ISO 4217; prices are typed in its major units. */ currency?: string; /** The event's time zone. */ zone: string }>()
const { t, locale } = useI18n()
const { confirm } = useConfirm()

const shown = computed(() => mode.value ?? (tiers.value.length ? (tiers.value.every((x) => x.price === 0) ? 'free' : 'paid') : null))
const full = computed(() => tiers.value.length >= EVENT_LIMITS.tiers)
const currencyName = computed(() => {
  if (!props.currency) return ''
  try { return new Intl.DisplayNames([locale.value], { type: 'currency' }).of(props.currency) ?? props.currency } catch { return props.currency }
})

/** A name no other ticket has: "VIP", then "VIP 2"… */
const unique = (name: string) => {
  const taken = new Set(tiers.value.map((x) => x.name.trim().toLowerCase()))
  if (!taken.has(name.toLowerCase())) return name
  for (let n = 2; ; n++) if (!taken.has(`${name} ${n}`.toLowerCase())) return `${name} ${n}`
}
interface Quick { key: string; preset: TierPreset; label: string; name: string; hint: string; description?: string }
const quick = computed<Quick[]>(() => [
  { key: 'general', preset: 'individual', label: t('builder.quick.general'), name: t('builder.quick.generalName'), hint: t('builder.quick.generalHint') },
  { key: 'vip', preset: 'vip', label: t('builder.quick.vip'), name: t('builder.quick.vip'), hint: t('builder.quick.vipHint') },
  { key: 'early', preset: 'custom', label: t('builder.quick.early'), name: t('builder.quick.early'), hint: t('builder.quick.earlyHint'), description: t('builder.quick.earlyHint') },
  { key: 'duo', preset: 'duo', label: t('builder.quick.duo'), name: t('builder.quick.duo'), hint: t('builder.quick.duoHint') },
  { key: 'table', preset: 'table', label: t('builder.quick.table'), name: t('builder.quick.table'), hint: t('builder.quick.tableHint') },
])
const add = (q?: Quick) => {
  const tier = newTier(q?.preset ?? 'custom')
  if (q) { tier.name = unique(q.name); if (q.description) tier.description = q.description }
  tiers.value.push(tier)
}
const choose = async (next: 'free' | 'paid') => {
  if (next === shown.value && mode.value) return
  if (next === 'free' && tiers.value.some((x) => x.price > 0)) {
    if (!(await confirm({ icon: Gift, tone: 'neutral', title: t('builder.kind.toFreeQ'), body: t('builder.kind.toFreeBody'), confirmLabel: t('builder.kind.toFreeYes') }))) return
    tiers.value.forEach((x) => { x.price = 0 })
  }
  mode.value = next
  if (!tiers.value.length) add(quick.value[0])
}
const remove = async (tier: DraftTier) => {
  const name = tier.name.trim() || t('builder.tiers.fallback')
  if (!(await confirm({ icon: Trash2, tone: 'bad', title: t('orgEvents.tier.removeQ', { name }), body: t('orgEvents.tier.removeBody'), confirmLabel: t('common.remove') }))) return
  tiers.value = tiers.value.filter((x) => x.uid !== tier.uid)
}
const move = (i: number, by: number) => {
  const next = [...tiers.value]
  const [x] = next.splice(i, 1)
  if (x) { next.splice(i + by, 0, x); tiers.value = next }
}
const others = (uid: string) => tiers.value.filter((x) => x.uid !== uid).map((x) => x.name)
const totals = computed(() => ({ tickets: tiers.value.reduce((s, x) => s + x.capacity, 0), people: tiers.value.reduce((s, x) => s + x.capacity * x.groupSize, 0), max: tiers.value.reduce((s, x) => s + x.capacity * x.price, 0) }))
const over = computed(() => !!props.limit && totals.value.people > props.limit)
const kinds = computed(() => ([
  { v: 'free', icon: Gift, label: t('builder.kind.free'), hint: t('builder.kind.freeHint') },
  { v: 'paid', icon: Ticket, label: t('builder.kind.paid'), hint: currencyName.value ? t('builder.kind.paidHint', { currency: currencyName.value }) : t('builder.kind.paidHintPlain') },
] as const))
</script>

<template>
  <div class="min-w-0">
    <fieldset class="min-w-0">
      <legend class="sr-only">{{ t('builder.kind.title') }}</legend>
      <div class="grid gap-2 sm:grid-cols-2" role="radiogroup" :aria-label="t('builder.kind.title')">
        <button v-for="k in kinds" :key="k.v" type="button" role="radio" :aria-checked="shown === k.v" class="flex min-w-0 cursor-pointer items-start gap-3 rounded-card border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" :class="shown === k.v ? 'border-pick bg-pick text-on-pick' : 'border-line hover:bg-tint'" @click="choose(k.v)">
          <component :is="k.icon" class="mt-0.5 h-5 w-5 shrink-0" :stroke-width="1.5" aria-hidden />
          <span class="min-w-0"><span class="block font-semibold [overflow-wrap:anywhere]">{{ k.label }}</span><span class="block text-sm opacity-75 [overflow-wrap:anywhere]">{{ k.hint }}</span></span>
        </button>
      </div>
    </fieldset>

    <template v-if="shown">
      <ul class="mt-5 space-y-4">
        <li v-for="(tier, i) in tiers" :key="tier.uid">
          <OrgEventTierFields v-model="tiers[i]!" :category="category" :currency="currency" :zone="zone" :others="others(tier.uid)" :touched="touched" :free-only="shown === 'free'" :can-up="i > 0" :can-down="i < tiers.length - 1" @remove="remove(tier)" @up="move(i, -1)" @down="move(i, 1)" />
        </li>
      </ul>
      <p v-if="!tiers.length" class="mt-5 rounded-card bg-tint p-4 text-sm text-mute">{{ t('builder.tiers.empty') }}</p>

      <div class="mt-5">
        <p class="flex items-center gap-1.5 text-sm font-semibold">{{ t(tiers.length ? 'builder.quick.another' : 'builder.quick.first') }}<UiHint :text="t('builder.quick.hint')" :label="t('builder.quick.another')" /></p>
        <ul class="mt-2 flex flex-wrap gap-2">
          <li v-for="q in quick" :key="q.key" class="max-w-full"><button type="button" class="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-ctl border border-line px-3.5 py-2 text-sm font-semibold hover:bg-tint disabled:opacity-40" :disabled="full" :title="q.hint" @click="add(q)"><Plus class="h-3.5 w-3.5 shrink-0" aria-hidden /><span class="truncate">{{ q.label }}</span></button></li>
          <li class="max-w-full"><button type="button" class="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-ctl border border-dashed border-mute/50 px-3.5 py-2 text-sm font-semibold hover:bg-tint disabled:opacity-40" :disabled="full" @click="add()"><Plus class="h-3.5 w-3.5 shrink-0" aria-hidden /><span class="truncate">{{ t('builder.tiers.addCustom') }}</span></button></li>
        </ul>
      </div>

      <dl v-if="tiers.length" class="mt-5 grid gap-3 rounded-panel p-4 text-center" :class="[over ? 'bg-bad-tint' : 'bg-grp', shown === 'free' ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3']" aria-live="polite">
        <div class="min-w-0"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('builder.tiers.totalTickets') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(totals.tickets) }}</dd></div>
        <div class="min-w-0"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ limit ? t('builder.tiers.totalPeopleRoom', { n: fmtNumber(limit) }) : t('builder.tiers.totalPeople') }}</dt><dd class="tabular font-display text-xl font-semibold" :class="over ? 'text-bad' : ''">{{ fmtNumber(totals.people) }}</dd></div>
        <div v-if="shown === 'paid'" class="col-span-2 min-w-0 sm:col-span-1"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('builder.tiers.ifAllSold') }}</dt><dd class="tabular font-display text-xl font-semibold [overflow-wrap:anywhere]">{{ fmtNaira(totals.max, currency) }}</dd></div>
      </dl>
    </template>
  </div>
</template>
