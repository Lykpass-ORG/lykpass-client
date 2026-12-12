<script setup lang="ts">
import type { EventForm } from '~/utils/eventForm'
import type { PickedPlace } from '~/utils/googlePlaces'
import { Coins, Lock, MapPinCheck } from 'lucide-vue-next'
/**
 * Where it happens: the country (any country LykPass is open in, whatever the organizer's own; it
 * decides the currency tickets are priced in), then for an event people come to, the venue, city and
 * address. Picking a venue from the suggestions fills the rest and keeps its place on the map; typing
 * the venue by hand afterwards drops that pin, because it no longer describes what is written.
 */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string>; /** Why the country can't change any more (tickets are sold), or ''. */ countryLocked?: string }>()
const { t, locale } = useI18n()
const id = useId()
const err = (field: string) => props.errors?.[field] ?? ''
const { countries } = useCountries()
const currency = computed(() => countries.value?.find((c) => c.code === f.value.country)?.currency ?? '')
const currencyName = computed(() => {
  if (!currency.value) return ''
  try { return new Intl.DisplayNames([locale.value], { type: 'currency' }).of(currency.value) ?? currency.value } catch { return currency.value }
})
const dropPin = () => { f.value.latitude = null; f.value.longitude = null; f.value.placeId = ''; f.value.placeZone = '' }
const pinned = computed(() => f.value.latitude !== null && f.value.longitude !== null)
function setCountry(code: string) {
  if (code === f.value.country) return
  f.value.country = code
  dropPin() // a place picked in another country isn't where this event is
}
// A place picked from the suggestions fills the rest of "where"; each box stays editable afterwards.
function onPlace(p: PickedPlace) {
  f.value.venue = p.venue.slice(0, EVENT_LIMITS.venue)
  if (p.address) f.value.address = p.address.slice(0, EVENT_LIMITS.address)
  if (p.city) f.value.city = p.city.slice(0, EVENT_LIMITS.short)
  f.value.latitude = p.latitude
  f.value.longitude = p.longitude
  f.value.placeId = p.placeId
  f.value.placeZone = p.timeZone
}
</script>

<template>
  <div class="space-y-6">
    <div class="min-w-0">
      <UiCountrySelect :model-value="f.country" supported :disabled="!!countryLocked" :label="t('orgEvents.form.country')" :placeholder="t('orgEvents.form.countryPlaceholder')" :error="err('country')" @update:model-value="setCountry">
        <template #hint><UiHint :text="t('orgEvents.hints.country')" :label="t('orgEvents.form.country')" /></template>
      </UiCountrySelect>
      <p v-if="countryLocked" class="mt-2 flex items-start gap-1.5 text-xs text-mute"><Lock class="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{{ countryLocked }}</p>
      <p v-if="currency" class="mt-2 flex items-start gap-2 text-sm text-ink-2" aria-live="polite"><Coins class="mt-0.5 h-4 w-4 shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><span class="min-w-0 [overflow-wrap:anywhere]">{{ t('orgEvents.form.currencyNote', { currency: currencyName, code: currency, symbol: currencySymbol(currency) }) }}</span></p>
      <slot name="country-note" />
    </div>

    <div v-if="f.format !== 'online'" class="grid gap-4 sm:grid-cols-2">
      <div class="min-w-0 sm:col-span-2">
        <UiFieldLabel :for="`${id}-v`" :label="t('builder.fields.venue')" :hint="t('orgEvents.hints.venue')" />
        <OrgEventVenueInput :id="`${id}-v`" v-model="f.venue" :maxlength="EVENT_LIMITS.venue" :country="f.country" :invalid="!!err('venue')" :input-class="[fieldCls, err('venue') ? 'border-bad' : ''].join(' ')" @pick="onPlace" @edit="dropPin" />
        <p v-if="err('venue')" class="mt-1 text-sm text-bad" role="alert">{{ err('venue') }}</p>
        <p v-if="pinned" class="mt-2 inline-flex max-w-full items-start gap-1.5 rounded-tag bg-ok-tint px-2.5 py-1 text-xs font-medium text-ok" role="status"><MapPinCheck class="mt-px h-3.5 w-3.5 shrink-0" aria-hidden /><span class="min-w-0">{{ t('orgEvents.venue.pinned') }}</span></p>
      </div>
      <div class="min-w-0">
        <label :for="`${id}-ci`" class="text-sm font-medium">{{ t('builder.fields.city') }}</label>
        <input :id="`${id}-ci`" v-model="f.city" :maxlength="EVENT_LIMITS.short" autocomplete="off" :aria-invalid="err('city') ? 'true' : undefined" :class="[fieldCls, err('city') ? 'border-bad' : '']">
        <p v-if="err('city')" class="mt-1 text-sm text-bad" role="alert">{{ err('city') }}</p>
      </div>
      <div class="min-w-0">
        <UiFieldLabel :for="`${id}-ad`" :label="t('builder.fields.address')" :hint="t('orgEvents.hints.address')" />
        <input :id="`${id}-ad`" v-model="f.address" :maxlength="EVENT_LIMITS.address" autocomplete="off" :class="[fieldCls, err('address') ? 'border-bad' : '']">
        <p v-if="err('address')" class="mt-1 text-sm text-bad" role="alert">{{ err('address') }}</p>
      </div>
    </div>
  </div>
</template>
