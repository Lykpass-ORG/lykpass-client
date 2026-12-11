<script setup lang="ts">
import { ArrowDown, ArrowUp, ChevronDown, EyeOff, Lightbulb, Lock, Trash2, Users } from 'lucide-vue-next'
import type { Category } from '~/types'
import type { DraftTier } from '~/composables/useCopilot'
/**
 * One ticket tier, as it is edited: used by the create wizard (through TierBuilder) and by the manage
 * page. What can no longer change once tickets are sold is locked here, with the reason next to it.
 */
const tier = defineModel<DraftTier>({ required: true })
const props = defineProps<{
  category: Category; /** ISO 4217; prices are typed in its major units. */ currency?: string; /** The event's time zone: the sales window is typed in it. */ zone: string
  /** Names of the event's other tiers (a name can't be used twice). */ others: string[]
  /** Show problems (after a first try at saving). */ touched?: boolean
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
const sizeLocked = computed(() => sold.value > 0 || (tier.value.preset !== 'custom' && tier.value.preset !== 'table'))
const free = computed(() => tier.value.price === 0)
const setFree = (v: boolean) => { tier.value.price = v ? 0 : tier.value.price || 0 }

// The less common settings stay folded away unless one of them is in use.
const more = ref(tier.value.hidden || tier.value.minPerOrder > 1 || !!tier.value.salesStartDate || !!tier.value.salesEndDate)
const today = computed(() => todayIn(props.zone))
const zone = computed(() => zoneLabel(props.zone))

/* ---- price suggestion from comparable events (kept as asked, so its words follow the active language) ---- */
const asked = ref<{ category: Category; groupSize: number } | null>(null)
const sugg = computed(() => (asked.value ? suggestPrice(asked.value.category, asked.value.groupSize) : null))
const suggest = () => { asked.value = { category: props.category, groupSize: tier.value.groupSize } }
const iconBtn = 'grid h-9 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink disabled:pointer-events-none disabled:opacity-35'
</script>

<template>
  <fieldset :disabled="disabled" class="min-w-0 rounded-card bg-surface p-4 ring-1 ring-sep sm:p-5">
    <legend class="sr-only">{{ tier.name || t('builder.tiers.fallback') }}</legend>
    <div class="flex min-w-0 items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <label :for="`${id}-n`" class="text-xs font-medium text-mute">{{ t('builder.tiers.name') }}</label>
        <input :id="`${id}-n`" v-model="tier.name" :maxlength="EVENT_LIMITS.tierName" :class="[fieldSmCls, touched && nameErr ? 'border-bad' : '']" :placeholder="t('builder.tiers.namePlaceholder')" :aria-invalid="touched && nameErr ? 'true' : undefined">
        <p v-if="touched && nameErr" class="mt-1 text-xs text-bad" role="alert">{{ nameErr }}</p>
      </div>
      <div class="mt-5 flex shrink-0 items-center">
        <button type="button" :class="iconBtn" :disabled="!canUp" :aria-label="t('orgEvents.tier.moveUp', { name: tier.name || t('builder.tiers.fallback') })" @click="emit('up')"><ArrowUp class="h-4 w-4" aria-hidden /></button>
        <button type="button" :class="iconBtn" :disabled="!canDown" :aria-label="t('orgEvents.tier.moveDown', { name: tier.name || t('builder.tiers.fallback') })" @click="emit('down')"><ArrowDown class="h-4 w-4" aria-hidden /></button>
        <button type="button" :class="[iconBtn, 'hover:!bg-bad-tint hover:!text-bad']" :disabled="!!removeBlock" :title="removeBlock || undefined" :aria-label="t('builder.tiers.remove', { name: tier.name || t('builder.tiers.fallback') })" @click="emit('remove')"><Trash2 class="h-4 w-4" aria-hidden /></button>
      </div>
    </div>
    <p v-if="sold > 0" class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mute"><span class="rounded-tag bg-ok-tint px-2 py-0.5 font-medium text-ok">{{ t('orgEvents.tier.sold', { n: fmtNumber(sold) }, sold) }}</span><span v-if="tier.hidden" class="inline-flex items-center gap-1"><EyeOff class="h-3 w-3" aria-hidden />{{ t('orgEvents.tier.hiddenBadge') }}</span></p>

    <div class="mt-3 flex flex-wrap gap-2" role="radiogroup" :aria-label="t('orgEvents.tier.kind')">
      <label v-for="o in [{ v: false, label: t('orgEvents.tier.paid') }, { v: true, label: t('builder.tiers.free') }]" :key="String(o.v)" class="cursor-pointer rounded-ctl border border-line px-4 py-2 text-sm font-semibold has-[:checked]:border-pick has-[:checked]:bg-pick has-[:checked]:text-on-pick">
        <input type="radio" :name="`${id}-kind`" class="sr-only" :checked="free === o.v" @change="setFree(o.v)">{{ o.label }}
      </label>
    </div>

    <div class="mt-3 grid grid-cols-2 items-end gap-3 lg:grid-cols-4">
      <div class="min-w-0"><label :for="`${id}-p`" class="text-xs font-medium text-mute">{{ t('builder.tiers.price', { currency: currencySymbol(currency) }) }}</label>
        <input :id="`${id}-p`" type="number" inputmode="decimal" min="0" step="any" :value="tier.price" :class="fieldSmCls" @input="tier.price = money($event)"></div>
      <div class="min-w-0"><label :for="`${id}-c`" class="text-xs font-medium text-mute">{{ t('builder.tiers.toSell') }}</label>
        <input :id="`${id}-c`" type="number" inputmode="numeric" :min="Math.max(1, sold)" :max="EVENT_LIMITS.capacity" :value="tier.capacity" :class="fieldSmCls" @input="tier.capacity = int($event, 1, EVENT_LIMITS.capacity)"></div>
      <div class="min-w-0"><label :for="`${id}-g`" class="flex items-center gap-1 text-xs font-medium text-mute"><Users class="h-3 w-3 shrink-0" aria-hidden /><span class="truncate">{{ t('builder.tiers.peoplePerTicket') }}</span></label>
        <input :id="`${id}-g`" type="number" inputmode="numeric" min="1" :max="EVENT_LIMITS.groupSize" :value="tier.groupSize" :disabled="sizeLocked" :class="[fieldSmCls, 'disabled:bg-tint disabled:text-mute']" @input="tier.groupSize = int($event, 1, EVENT_LIMITS.groupSize)"></div>
      <div class="min-w-0"><label :for="`${id}-m`" class="text-xs font-medium text-mute">{{ t('builder.tiers.maxPerOrder') }}</label>
        <input :id="`${id}-m`" type="number" inputmode="numeric" min="1" :max="EVENT_LIMITS.perOrder" :value="tier.maxPerOrder" :class="fieldSmCls" @input="tier.maxPerOrder = int($event, 1, EVENT_LIMITS.perOrder)"></div>
    </div>
    <p v-if="sold > 0" class="mt-2 flex items-start gap-1.5 text-xs text-mute"><Lock class="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{{ t('orgEvents.tier.soldRules', { n: fmtNumber(sold) }, sold) }}</p>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p class="min-w-0 text-mute"><template v-if="free"><span class="font-semibold text-ok">{{ t('builder.tiers.free') }}</span> {{ t('builder.tiers.freeNote') }}{{ ' ' }}</template><template v-if="tier.groupSize > 1 && !free">{{ t('builder.tiers.perPerson', { price: naira(Math.round(tier.price / tier.groupSize), currency) }) }}{{ ' ' }}</template>{{ t('builder.tiers.admitsTotal', tier.capacity * tier.groupSize) }} <template v-if="tier.groupSize > 1">{{ t('builder.tiers.groupNote') }}</template></p>
      <button v-if="!free || !asked" type="button" class="inline-flex items-center gap-1.5 font-medium text-brand-ink underline-offset-4 hover:underline" @click="suggest"><Lightbulb class="h-4 w-4 shrink-0" aria-hidden /> {{ t('builder.tiers.suggest') }}</button>
    </div>
    <UiCollapse v-if="sugg" id="price-suggestion" class="mt-3" :title="t('builder.tiers.suggestion')" ai :hint="sugg.price ? naira(sugg.price, currency) : t('builder.tiers.noSuggestion')">
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm"><p class="flex items-center gap-2 font-semibold"><UiAiLabel /> {{ sugg.price ? naira(sugg.price, currency) : t('builder.tiers.noSuggestion') }}</p><UiAppButton v-if="sugg.price" variant="night" @click="tier.price = sugg.price">{{ t('builder.tiers.useSuggestion') }}</UiAppButton></div>
      <p class="mt-1 text-sm text-mute">{{ sugg.note }}</p>
      <ul v-if="sugg.comparables.length" class="mt-2 divide-y divide-line text-sm">
        <li v-for="c in sugg.comparables" :key="c.event + c.tier" class="flex justify-between gap-3 py-1.5"><span class="min-w-0 truncate">{{ c.event }} · {{ c.tier }}</span><span class="tabular shrink-0">{{ t('builder.tiers.perPersonShort', { price: naira(c.perPerson, currency) }) }}</span></li>
      </ul>
    </UiCollapse>

    <div class="mt-4 grid gap-3">
      <div class="min-w-0"><label :for="`${id}-d`" class="text-xs font-medium text-mute">{{ t('orgEvents.tier.description') }}</label><input :id="`${id}-d`" v-model="tier.description" :maxlength="EVENT_LIMITS.tierText" :class="fieldSmCls" :placeholder="t('orgEvents.tier.descriptionPh')"></div>
      <OrgEventChipsInput :id="`${id}-k`" v-model="tier.perks" small :label="t('orgEvents.tier.perks')" :max="EVENT_LIMITS.perks" :max-length="EVENT_LIMITS.perk" :placeholder="t('orgEvents.tier.perksPh')" />
    </div>

    <button type="button" class="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 underline-offset-4 hover:underline" :aria-expanded="more" :aria-controls="`${id}-more`" @click="more = !more"><ChevronDown class="h-4 w-4 shrink-0 transition-transform" :class="more ? 'rotate-180' : ''" aria-hidden />{{ t('orgEvents.tier.more') }}</button>
    <div v-show="more" :id="`${id}-more`" class="mt-3 space-y-4 rounded-card bg-grp p-4">
      <div class="grid gap-3 sm:grid-cols-2">
        <div class="min-w-0"><label :for="`${id}-mn`" class="text-xs font-medium text-mute">{{ t('orgEvents.tier.minPerOrder') }}</label>
          <input :id="`${id}-mn`" type="number" inputmode="numeric" min="1" :max="EVENT_LIMITS.perOrder" :value="tier.minPerOrder" :class="fieldSmCls" @input="tier.minPerOrder = int($event, 1, EVENT_LIMITS.perOrder)"></div>
      </div>
      <div class="min-w-0">
        <p class="text-xs font-medium text-mute">{{ t('orgEvents.tier.salesStart') }} <span class="font-normal">({{ zone }})</span></p>
        <div class="mt-1 grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
          <UiAppDatePicker :id="`${id}-ss`" v-model="tier.salesStartDate" :label="t('orgEvents.tier.salesStart')" :placeholder="t('orgEvents.tier.salesStartNow')" />
          <UiAppTimePicker v-if="tier.salesStartDate" v-model="tier.salesStartTime" :label="t('orgEvents.tier.salesStartTime')" />
          <button v-if="tier.salesStartDate" type="button" class="justify-self-start text-sm font-medium text-mute underline-offset-4 hover:text-ink hover:underline" @click="tier.salesStartDate = ''">{{ t('orgEvents.tier.clear') }}</button>
        </div>
      </div>
      <div class="min-w-0">
        <p class="text-xs font-medium text-mute">{{ t('orgEvents.tier.salesEnd') }} <span class="font-normal">({{ zone }})</span></p>
        <div class="mt-1 grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
          <UiAppDatePicker :id="`${id}-se`" v-model="tier.salesEndDate" :min="tier.salesStartDate || today" :label="t('orgEvents.tier.salesEnd')" :placeholder="t('orgEvents.tier.salesEndEvent')" />
          <UiAppTimePicker v-if="tier.salesEndDate" v-model="tier.salesEndTime" :label="t('orgEvents.tier.salesEndTime')" />
          <button v-if="tier.salesEndDate" type="button" class="justify-self-start text-sm font-medium text-mute underline-offset-4 hover:text-ink hover:underline" @click="tier.salesEndDate = ''">{{ t('orgEvents.tier.clear') }}</button>
        </div>
      </div>
      <label class="flex cursor-pointer items-start gap-3 text-sm"><input v-model="tier.hidden" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"><span class="min-w-0"><span class="block font-medium">{{ t('orgEvents.tier.hidden') }}</span><span class="block text-xs text-mute">{{ t('orgEvents.tier.hiddenHint') }}</span></span></label>
    </div>

    <ul v-if="touched && otherProblems.length" class="mt-3 space-y-1 text-sm text-bad" role="alert"><li v-for="p in otherProblems" :key="p">{{ p }}</li></ul>
    <slot />
  </fieldset>
</template>
