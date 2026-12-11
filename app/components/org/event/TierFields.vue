<script setup lang="ts">
import { ArrowDown, ArrowUp, ChevronDown, EyeOff, Lightbulb, Lock, Trash2 } from 'lucide-vue-next'
import type { Category } from '~/types'
import type { DraftTier } from '~/composables/useCopilot'
import { presetFor } from '~/data/tierPresets'
/**
 * One ticket, as it is edited: used by the create wizard (through TierBuilder) and by the manage page.
 * The card leads with the three things every ticket needs (its name, its price, how many) and says in
 * one line what that adds up to; everything else sits under "More options", each with a hint. What can
 * no longer change once tickets are sold is locked here, with the reason next to it.
 */
const tier = defineModel<DraftTier>({ required: true })
const props = defineProps<{
  category: Category; /** ISO 4217; prices are typed in its major units. */ currency?: string; /** The event's time zone: the sales window is typed in it. */ zone: string
  /** Names of the event's other tiers (a name can't be used twice). */ others: string[]
  /** Show problems (after a first try at saving). */ touched?: boolean
  /** The whole event is free: there is no price to type. */ freeOnly?: boolean
  canUp?: boolean; canDown?: boolean; /** Why this tier can't be removed, or ''. */ removeBlock?: string; disabled?: boolean
}>()
const emit = defineEmits<{ remove: []; up: []; down: [] }>()
const { t } = useI18n()
const id = useId()
const sold = computed(() => tier.value.sold)
const problems = computed(() => tierProblems(tier.value, props.others, props.zone))
const nameErr = computed(() => (!tier.value.name.trim() ? t('builder.tiers.nameRequired') : props.others.some((o) => o.trim().toLowerCase() === tier.value.name.trim().toLowerCase()) ? t('builder.errors.tierNamesUnique') : ''))
const otherProblems = computed(() => problems.value.filter((p) => p !== nameErr.value))
const int = (e: Event, min: number, max: number) => Math.max(min, Math.min(max, Math.floor(Number((e.target as HTMLInputElement).value) || 0)))
const money = (e: Event) => Math.max(0, Math.round((Number((e.target as HTMLInputElement).value) || 0) * 100) / 100)
const selectAll = (e: Event) => (e.target as HTMLInputElement).select()
const free = computed(() => props.freeOnly || tier.value.price === 0)
const label = computed(() => tier.value.name.trim() || t('builder.tiers.fallback'))
// A ready-made ticket (Duo, VIP…) whose size is changed becomes the organizer's own.
const setGroupSize = (e: Event) => {
  const n = int(e, 1, EVENT_LIMITS.groupSize)
  tier.value.groupSize = n
  if (tier.value.preset !== 'custom' && tier.value.preset !== 'table' && presetFor(tier.value.preset)?.groupSize !== n) tier.value.preset = 'custom'
}

/** "100 tickets · ₦5,000 each": what the card adds up to, in plain words. */
const summary = computed(() => {
  const n = tier.value.capacity
  const parts = [free.value ? t('orgEvents.tier.summaryFree', { n: fmtNumber(n) }, n) : t('orgEvents.tier.summary', { n: fmtNumber(n), price: fmtNaira(tier.value.price, props.currency) }, n)]
  if (tier.value.groupSize > 1) parts.push(t('orgEvents.tier.summaryGroup', { size: tier.value.groupSize, people: fmtNumber(n * tier.value.groupSize) }))
  return parts.join(' · ')
})

// The less common settings stay folded away unless one of them is in use.
const more = ref(tier.value.hidden || tier.value.minPerOrder > 1 || !!tier.value.salesStartDate || !!tier.value.salesEndDate)
const today = computed(() => todayIn(props.zone))
const zone = computed(() => zoneLabel(props.zone))

/* ---- price suggestion from comparable events (kept as asked, so its words follow the active language) ---- */
const asked = ref<{ category: Category; groupSize: number } | null>(null)
const sugg = computed(() => (asked.value ? suggestPrice(asked.value.category, asked.value.groupSize) : null))
const suggest = () => { asked.value = { category: props.category, groupSize: tier.value.groupSize } }
const iconBtn = 'grid h-10 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink active:bg-tint disabled:pointer-events-none disabled:opacity-35 sm:h-9'
const box = 'mt-1 flex min-w-0 items-center rounded-card border border-line bg-paper field-draw'
</script>

<template>
  <fieldset :disabled="disabled" class="min-w-0 rounded-card bg-surface p-4 ring-1 ring-sep sm:p-5">
    <legend class="sr-only">{{ label }}</legend>
    <div class="flex min-w-0 items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <label :for="`${id}-n`" class="text-xs font-medium text-mute">{{ t('builder.tiers.name') }}</label>
        <input :id="`${id}-n`" v-model="tier.name" :maxlength="EVENT_LIMITS.tierName" :class="[fieldSmCls, '!text-base font-semibold', touched && nameErr ? 'border-bad' : '']" :placeholder="t('builder.tiers.namePlaceholder')" :aria-invalid="touched && nameErr ? 'true' : undefined">
        <p v-if="touched && nameErr" class="mt-1 text-xs text-bad" role="alert">{{ nameErr }}</p>
      </div>
      <div class="mt-5 flex shrink-0 items-center">
        <button type="button" :class="[iconBtn, 'max-[359px]:w-8']" :disabled="!canUp" :aria-label="t('orgEvents.tier.moveUp', { name: label })" @click="emit('up')"><ArrowUp class="h-4 w-4" aria-hidden /></button>
        <button type="button" :class="[iconBtn, 'max-[359px]:w-8']" :disabled="!canDown" :aria-label="t('orgEvents.tier.moveDown', { name: label })" @click="emit('down')"><ArrowDown class="h-4 w-4" aria-hidden /></button>
        <button type="button" :class="[iconBtn, 'hover:!bg-bad-tint hover:!text-bad max-[359px]:w-8']" :disabled="!!removeBlock" :title="removeBlock || undefined" :aria-label="t('builder.tiers.remove', { name: label })" @click="emit('remove')"><Trash2 class="h-4 w-4" aria-hidden /></button>
      </div>
    </div>

    <div class="mt-3 grid items-start gap-3" :class="freeOnly ? '' : 'grid-cols-2'">
      <div v-if="!freeOnly" class="min-w-0">
        <UiFieldLabel :for="`${id}-p`" :label="t('builder.tiers.price')" small :hint="t('orgEvents.hints.price', { currency: currency ?? '' })" />
        <div :class="box">
          <span class="shrink-0 pl-3 text-sm text-mute" aria-hidden="true">{{ currencySymbol(currency) }}</span>
          <input :id="`${id}-p`" type="number" inputmode="decimal" min="0" step="any" :value="tier.price" :aria-describedby="`${id}-pc`" class="field-bare tabular w-full min-w-0 flex-1 bg-transparent py-2.5 pl-1.5 pr-3 text-base sm:text-sm" @focus="selectAll" @input="tier.price = money($event)">
        </div>
        <span :id="`${id}-pc`" class="sr-only">{{ currency }}</span>
      </div>
      <div class="min-w-0" :class="freeOnly ? 'max-w-[14rem]' : ''">
        <UiFieldLabel :for="`${id}-c`" :label="t('builder.tiers.toSell')" small :hint="t('orgEvents.hints.capacity')" />
        <input :id="`${id}-c`" type="number" inputmode="numeric" :min="Math.max(1, sold)" :max="EVENT_LIMITS.capacity" :value="tier.capacity" :class="[fieldSmCls, 'tabular']" @focus="selectAll" @input="tier.capacity = int($event, 1, EVENT_LIMITS.capacity)">
      </div>
    </div>

    <p class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" aria-live="polite">
      <span class="min-w-0 font-medium [overflow-wrap:anywhere]">{{ summary }}</span>
      <span v-if="sold > 0" class="rounded-tag bg-ok-tint px-2 py-0.5 text-xs font-medium text-ok">{{ t('orgEvents.tier.sold', { n: fmtNumber(sold) }, sold) }}</span>
      <span v-if="tier.hidden" class="inline-flex items-center gap-1 rounded-tag bg-tint px-2 py-0.5 text-xs font-medium text-mute"><EyeOff class="h-3 w-3" aria-hidden />{{ t('orgEvents.tier.hiddenBadge') }}</span>
    </p>
    <p v-if="free || tier.groupSize > 1" class="mt-1 text-xs text-mute">
      <template v-if="tier.groupSize > 1 && !free">{{ t('builder.tiers.perPerson', { price: naira(Math.round(tier.price / tier.groupSize), currency) }) }}{{ ' ' }}</template>
      <template v-if="tier.groupSize > 1">{{ t('builder.tiers.groupNote') }}</template>
      <template v-else>{{ freeOnly ? t('builder.tiers.freeNote') : t('builder.tiers.freeAtZero') }}</template>
    </p>
    <p v-if="sold > 0" class="mt-2 flex items-start gap-1.5 text-xs text-mute"><Lock class="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{{ t('orgEvents.tier.soldRules', { n: fmtNumber(sold) }, sold) }}</p>

    <button type="button" class="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-ink underline-offset-4 hover:underline" :aria-expanded="more" :aria-controls="`${id}-more`" @click="more = !more"><ChevronDown class="h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none" :class="more ? 'rotate-180' : ''" aria-hidden />{{ more ? t('orgEvents.tier.less') : t('orgEvents.tier.more') }}</button>
    <div v-show="more" :id="`${id}-more`" class="mt-2 space-y-4 rounded-card bg-grp p-4">
      <div class="min-w-0">
        <UiFieldLabel :for="`${id}-d`" :label="t('orgEvents.tier.description')" small :hint="t('orgEvents.hints.tierDescription')" />
        <input :id="`${id}-d`" v-model="tier.description" :maxlength="EVENT_LIMITS.tierText" :class="fieldSmCls" :placeholder="t('orgEvents.tier.descriptionPh')">
      </div>
      <OrgEventChipsInput :id="`${id}-k`" v-model="tier.perks" small :label="t('orgEvents.tier.perks')" :tip="t('orgEvents.hints.perks')" :max="EVENT_LIMITS.perks" :max-length="EVENT_LIMITS.perk" :placeholder="t('orgEvents.tier.perksPh')" />
      <div class="grid gap-3 sm:grid-cols-3">
        <div class="min-w-0">
          <UiFieldLabel :for="`${id}-g`" :label="t('builder.tiers.peoplePerTicket')" small :hint="t('orgEvents.hints.groupSize')" />
          <input :id="`${id}-g`" type="number" inputmode="numeric" min="1" :max="EVENT_LIMITS.groupSize" :value="tier.groupSize" :disabled="sold > 0" :class="[fieldSmCls, 'tabular disabled:bg-tint disabled:text-mute']" @focus="selectAll" @input="setGroupSize">
        </div>
        <div class="min-w-0">
          <UiFieldLabel :for="`${id}-mn`" :label="t('orgEvents.tier.minPerOrder')" small :hint="t('orgEvents.hints.minPerOrder')" />
          <input :id="`${id}-mn`" type="number" inputmode="numeric" min="1" :max="EVENT_LIMITS.perOrder" :value="tier.minPerOrder" :class="[fieldSmCls, 'tabular']" @focus="selectAll" @input="tier.minPerOrder = int($event, 1, EVENT_LIMITS.perOrder)">
        </div>
        <div class="min-w-0">
          <UiFieldLabel :for="`${id}-m`" :label="t('builder.tiers.maxPerOrder')" small :hint="t('orgEvents.hints.maxPerOrder')" />
          <input :id="`${id}-m`" type="number" inputmode="numeric" min="1" :max="EVENT_LIMITS.perOrder" :value="tier.maxPerOrder" :class="[fieldSmCls, 'tabular']" @focus="selectAll" @input="tier.maxPerOrder = int($event, 1, EVENT_LIMITS.perOrder)">
        </div>
      </div>
      <div class="min-w-0">
        <UiFieldLabel :for="`${id}-ss`" :label="t('orgEvents.tier.salesStart')" small :note="`(${zone})`" :hint="t('orgEvents.hints.salesStart')" />
        <div class="mt-1 grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
          <UiAppDatePicker :id="`${id}-ss`" v-model="tier.salesStartDate" :label="t('orgEvents.tier.salesStart')" :placeholder="t('orgEvents.tier.salesStartNow')" />
          <UiAppTimePicker v-if="tier.salesStartDate" v-model="tier.salesStartTime" :label="t('orgEvents.tier.salesStartTime')" />
          <button v-if="tier.salesStartDate" type="button" class="inline-flex items-center justify-self-start text-sm font-medium text-mute underline-offset-4 hover:text-ink hover:underline max-sm:min-h-10" @click="tier.salesStartDate = ''">{{ t('orgEvents.tier.clear') }}</button>
        </div>
      </div>
      <div class="min-w-0">
        <UiFieldLabel :for="`${id}-se`" :label="t('orgEvents.tier.salesEnd')" small :note="`(${zone})`" :hint="t('orgEvents.hints.salesEnd')" />
        <div class="mt-1 grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
          <UiAppDatePicker :id="`${id}-se`" v-model="tier.salesEndDate" :min="tier.salesStartDate || today" :label="t('orgEvents.tier.salesEnd')" :placeholder="t('orgEvents.tier.salesEndEvent')" />
          <UiAppTimePicker v-if="tier.salesEndDate" v-model="tier.salesEndTime" :label="t('orgEvents.tier.salesEndTime')" />
          <button v-if="tier.salesEndDate" type="button" class="inline-flex items-center justify-self-start text-sm font-medium text-mute underline-offset-4 hover:text-ink hover:underline max-sm:min-h-10" @click="tier.salesEndDate = ''">{{ t('orgEvents.tier.clear') }}</button>
        </div>
      </div>
      <div class="flex items-start gap-2">
        <label class="flex min-w-0 cursor-pointer items-start gap-3 text-sm"><input v-model="tier.hidden" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"><span class="min-w-0 font-medium">{{ t('orgEvents.tier.hidden') }}</span></label>
        <UiHint :text="t('orgEvents.tier.hiddenHint')" :label="t('orgEvents.tier.hidden')" />
      </div>
      <div v-if="!freeOnly" class="min-w-0">
        <button type="button" class="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="suggest"><Lightbulb class="h-4 w-4 shrink-0" aria-hidden /> {{ t('builder.tiers.suggest') }}</button>
        <UiCollapse v-if="sugg" id="price-suggestion" class="mt-2" :title="t('builder.tiers.suggestion')" ai :hint="sugg.price ? naira(sugg.price, currency) : t('builder.tiers.noSuggestion')">
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm"><p class="flex items-center gap-2 font-semibold"><UiAiLabel /> {{ sugg.price ? naira(sugg.price, currency) : t('builder.tiers.noSuggestion') }}</p><UiAppButton v-if="sugg.price" variant="night" @click="tier.price = sugg.price">{{ t('builder.tiers.useSuggestion') }}</UiAppButton></div>
          <p class="mt-1 text-sm text-mute">{{ sugg.note }}</p>
          <ul v-if="sugg.comparables.length" class="mt-2 divide-y divide-line text-sm">
            <li v-for="c in sugg.comparables" :key="c.event + c.tier" class="flex justify-between gap-3 py-1.5"><span class="min-w-0 truncate">{{ c.event }} · {{ c.tier }}</span><span class="tabular shrink-0">{{ t('builder.tiers.perPersonShort', { price: naira(c.perPerson, currency) }) }}</span></li>
          </ul>
        </UiCollapse>
      </div>
    </div>

    <ul v-if="touched && otherProblems.length" class="mt-3 space-y-1 text-sm text-bad" role="alert"><li v-for="p in otherProblems" :key="p">{{ p }}</li></ul>
    <slot />
  </fieldset>
</template>
