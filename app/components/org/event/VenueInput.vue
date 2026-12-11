<script setup lang="ts">
import { MapPin } from 'lucide-vue-next'
import { loadPlaces, type PlacePrediction } from '~/utils/googlePlaces'
/**
 * The venue box. With a Google Maps key it suggests real places as you type; picking one also hands
 * back its address and city. Without a key, or when Google can't be reached, it is a plain text box:
 * whatever is typed is always kept, so suggestions are a help and never a requirement.
 */
const model = defineModel<string>({ required: true })
const props = defineProps<{ id: string; maxlength: number; inputClass?: string }>()
const emit = defineEmits<{ pick: [place: { venue: string; address: string; city: string }] }>()
const { t, locale } = useI18n()
const key = String(useRuntimeConfig().public.googleMapsKey ?? '')

interface Item { id: string; main: string; secondary: string; prediction: PlacePrediction }
const items = ref<Item[]>([])
const open = ref(false)
const active = ref(-1)
const off = ref(!key)
let token: object | null = null // one billing session: the typing plus the place that gets picked
let seq = 0
let timer: ReturnType<typeof setTimeout> | undefined

const close = () => { open.value = false; active.value = -1 }
function onInput() {
  clearTimeout(timer)
  const q = model.value.trim()
  if (off.value || q.length < 3) { seq++; items.value = []; close(); return }
  timer = setTimeout(() => search(q), 250)
}
async function search(q: string) {
  const n = ++seq
  try {
    const lib = await loadPlaces(key, locale.value)
    token ??= new lib.AutocompleteSessionToken()
    const { suggestions } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: token, language: locale.value })
    if (n !== seq) return // a newer search is on its way
    items.value = suggestions.flatMap((s) => (s.placePrediction ? [s.placePrediction] : [])).slice(0, 5).map((p) => ({
      id: p.placeId, main: (p.mainText ?? p.text).toString(), secondary: p.secondaryText?.toString() ?? '', prediction: p,
    }))
    active.value = -1
    open.value = items.value.length > 0
  } catch { off.value = true; items.value = []; close() }
}
async function pick(i: number) {
  const it = items.value[i]
  if (!it) return
  seq++
  close()
  model.value = it.main.slice(0, props.maxlength)
  try {
    const place = it.prediction.toPlace()
    await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'addressComponents'] })
    const part = (type: string) => place.addressComponents?.find((c) => c.types.includes(type))?.longText ?? ''
    emit('pick', {
      venue: place.displayName || it.main,
      address: place.formattedAddress || it.secondary,
      city: part('locality') || part('postal_town') || part('administrative_area_level_2') || part('administrative_area_level_1'),
    })
  } catch { emit('pick', { venue: it.main, address: it.secondary, city: '' }) }
  token = null
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' && !open.value && items.value.length) { e.preventDefault(); open.value = true; active.value = 0; return }
  if (!open.value) return
  const n = items.value.length
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = (active.value + 1) % n }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = (active.value - 1 + n) % n }
  else if (e.key === 'Enter' && active.value >= 0) { e.preventDefault(); pick(active.value) }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="min-w-0">
    <div class="relative">
    <input
      :id="id" v-model="model" :maxlength="maxlength" :class="inputClass" autocomplete="off"
      :role="off ? undefined : 'combobox'" :aria-autocomplete="off ? undefined : 'list'" :aria-expanded="off ? undefined : open" :aria-controls="off ? undefined : `${id}-list`"
      :aria-activedescendant="open && active >= 0 ? `${id}-o${active}` : undefined" :aria-describedby="off ? undefined : `${id}-hint`"
      @input="onInput" @keydown="onKey" @blur="close" @focus="open = items.length > 0 && model.trim().length >= 3"
    >
    <div v-show="open" class="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-card bg-surface shadow-lift ring-1 ring-line">
      <ul :id="`${id}-list`" role="listbox" :aria-label="t('orgEvents.venue.suggestions')" class="max-h-72 overflow-y-auto overscroll-contain py-1">
        <li
          v-for="(it, i) in items" :id="`${id}-o${i}`" :key="it.id" role="option" :aria-selected="i === active"
          class="flex min-w-0 cursor-pointer items-start gap-3 px-3 py-2.5" :class="i === active ? 'bg-tint' : ''"
          @mousedown.prevent="pick(i)" @mousemove="active = i"
        >
          <MapPin class="mt-0.5 h-4 w-4 shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
          <span class="min-w-0"><span class="block truncate text-sm font-medium">{{ it.main }}</span><span v-if="it.secondary" class="block truncate text-xs text-mute">{{ it.secondary }}</span></span>
        </li>
      </ul>
      <p class="border-t border-sep px-3 py-1.5 text-right text-[0.7rem] text-mute" translate="no">Google Maps</p>
    </div>
    </div>
    <p v-if="!off" :id="`${id}-hint`" class="mt-1 text-xs text-mute">{{ t('orgEvents.venue.hint') }}</p>
    <p class="sr-only" aria-live="polite">{{ open ? t('orgEvents.venue.count', items.length) : '' }}</p>
  </div>
</template>
