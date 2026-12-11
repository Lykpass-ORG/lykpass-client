<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { tierPresets } from '~/data/tierPresets'
import type { Category } from '~/types'
import type { DraftTier } from '~/composables/useCopilot'
/** The tickets of an event being created: add from the general presets or from scratch, edit, reorder, remove. */
const tiers = defineModel<DraftTier[]>({ required: true })
const props = defineProps<{ category: Category; touched?: boolean; limit?: number; /** ISO 4217; prices are typed in its major units. */ currency?: string; /** The event's time zone. */ zone: string }>()
const { t } = useI18n()

const full = computed(() => tiers.value.length >= EVENT_LIMITS.tiers)
const used = computed(() => new Set(tiers.value.map((x) => x.preset)))
const addPreset = (key: DraftTier['preset']) => tiers.value.push(newTier(key))
const remove = (uid: string) => { tiers.value = tiers.value.filter((x) => x.uid !== uid) }
const move = (i: number, by: number) => {
  const next = [...tiers.value]
  const [x] = next.splice(i, 1)
  if (x) { next.splice(i + by, 0, x); tiers.value = next }
}
const others = (uid: string) => tiers.value.filter((x) => x.uid !== uid).map((x) => x.name)
const totals = computed(() => ({ tickets: tiers.value.reduce((s, x) => s + x.capacity, 0), people: tiers.value.reduce((s, x) => s + x.capacity * x.groupSize, 0), max: tiers.value.reduce((s, x) => s + x.capacity * x.price, 0) }))
</script>

<template>
  <div class="min-w-0">
    <p class="text-sm font-semibold">{{ t('builder.tiers.add') }}</p>
    <ul class="mt-2 flex flex-wrap gap-2">
      <li v-for="p in tierPresets" :key="p.key"><button type="button" class="inline-flex items-center gap-1.5 rounded-ctl border border-line px-4 py-2 text-sm font-semibold hover:bg-tint disabled:opacity-40" :disabled="used.has(p.key) || full" :title="p.hint" @click="addPreset(p.key)"><Plus class="h-3.5 w-3.5 shrink-0" aria-hidden /> {{ p.name }}<span v-if="p.groupSize > 1 && !p.sizeEditable" class="text-xs text-mute">({{ p.groupSize }})</span></button></li>
      <li><button type="button" class="inline-flex items-center gap-1.5 rounded-ctl border border-dashed border-mute/50 px-4 py-2 text-sm font-semibold hover:bg-tint disabled:opacity-40" :disabled="full" @click="addPreset('custom')"><Plus class="h-3.5 w-3.5 shrink-0" aria-hidden /> {{ t('builder.tiers.addCustom') }}</button></li>
    </ul>
    <p class="mt-2 text-xs text-mute">{{ t('orgEvents.tier.presetsNote') }}</p>

    <p v-if="!tiers.length" class="mt-5 rounded-card bg-tint p-4 text-sm text-mute">{{ t('builder.tiers.empty') }}</p>
    <ul class="mt-5 space-y-4">
      <li v-for="(tier, i) in tiers" :key="tier.uid">
        <OrgEventTierFields v-model="tiers[i]!" :category="category" :currency="currency" :zone="zone" :others="others(tier.uid)" :touched="touched" :can-up="i > 0" :can-down="i < tiers.length - 1" @remove="remove(tier.uid)" @up="move(i, -1)" @down="move(i, 1)" />
      </li>
    </ul>

    <dl v-if="tiers.length" class="mt-5 grid grid-cols-3 gap-3 rounded-panel p-4 text-center" :class="limit && totals.people > limit ? 'bg-bad-tint' : 'bg-grp'">
      <div class="min-w-0"><dt class="text-xs text-mute">{{ t('builder.tiers.totalTickets') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(totals.tickets) }}</dd></div>
      <div class="min-w-0"><dt class="text-xs text-mute">{{ limit ? t('builder.tiers.totalPeopleRoom', { n: limit }) : t('builder.tiers.totalPeople') }}</dt><dd class="tabular font-display text-xl font-semibold" :class="limit && totals.people > limit ? 'text-bad' : ''">{{ fmtNumber(totals.people) }}</dd></div>
      <div class="min-w-0"><dt class="text-xs text-mute">{{ t('builder.tiers.ifAllSold') }}</dt><dd class="tabular font-display text-lg font-semibold [overflow-wrap:anywhere] sm:text-xl">{{ fmtNaira(totals.max, currency) }}</dd></div>
    </dl>
  </div>
</template>
