<script setup lang="ts">
import { Lightbulb, Lock, Plus, Trash2, Users } from 'lucide-vue-next'
import { tierPresets } from '~/data/tierPresets'
import type { Category } from '~/types'
import type { DraftTier, Comparable } from '~/composables/useCopilot'

const tiers = defineModel<DraftTier[]>({ required: true })
const mode = defineModel<'standard' | 'custom'>('mode', { default: 'standard' })
const props = defineProps<{ category: Category; touched?: boolean; limit?: number }>()

const used = computed(() => new Set(tiers.value.map((t) => t.preset)))
const addPreset = (key: DraftTier['preset']) => tiers.value.push(newTier(key))
const addCustom = () => { const t = newTier('custom'); t.name = ''; t.groupSize = 1; tiers.value.push(t) }
const remove = (uid: string) => (tiers.value = tiers.value.filter((t) => t.uid !== uid))

const sugg = reactive<Record<string, { price: number | null; comparables: Comparable[]; note: string } | undefined>>({})
const suggest = (t: DraftTier) => { sugg[t.uid] = suggestPrice(props.category, t.groupSize) }
const useSuggestion = (t: DraftTier) => { const s = sugg[t.uid]; if (s?.price) t.price = s.price }

const nameErr = (t: DraftTier) => (!t.name.trim() ? 'Give this tier a name' : tiers.value.filter((x) => x.name.trim().toLowerCase() === t.name.trim().toLowerCase()).length > 1 ? 'Tier names must be different' : '')
const num = (e: Event) => Math.max(0, Math.floor(Number((e.target as HTMLInputElement).value) || 0))
const inputCls = 'mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-2.5 text-sm focus:border-brand focus:outline-none'
const totals = computed(() => ({ tickets: tiers.value.reduce((s, t) => s + t.capacity, 0), people: tiers.value.reduce((s, t) => s + t.capacity * t.groupSize, 0), max: tiers.value.reduce((s, t) => s + t.capacity * t.price, 0) }))
</script>

<template>
  <div>
    <fieldset>
      <legend class="text-sm font-semibold">How do you want to set up tickets?</legend>
      <div class="mt-2 grid gap-3 sm:grid-cols-2">
        <label class="flex cursor-pointer gap-3 rounded-2xl border p-4 has-[:checked]:border-brand has-[:checked]:bg-tint" :class="mode === 'standard' ? '' : 'border-line'">
          <input v-model="mode" type="radio" value="standard" class="mt-1 h-5 w-5 accent-[var(--brand)]" />
          <span><span class="block font-semibold">General tiers</span><span class="block text-sm text-mute">Pick from standard names: Individual, Duo, Trio, Group of 5, Table, VIP access. Buyers recognise them.</span></span>
        </label>
        <label class="flex cursor-pointer gap-3 rounded-2xl border p-4 has-[:checked]:border-brand has-[:checked]:bg-tint" :class="mode === 'custom' ? '' : 'border-line'">
          <input v-model="mode" type="radio" value="custom" class="mt-1 h-5 w-5 accent-[var(--brand)]" />
          <span><span class="block font-semibold">Custom tiers</span><span class="block text-sm text-mute">Name your own tiers, set how many people each admits and how many you'll sell.</span></span>
        </label>
      </div>
    </fieldset>

    <div class="mt-5">
      <template v-if="mode === 'standard'">
        <p class="text-sm font-semibold">Add a tier</p>
        <ul class="mt-2 flex flex-wrap gap-2">
          <li v-for="p in tierPresets" :key="p.key"><button type="button" class="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-tint disabled:opacity-40" :disabled="used.has(p.key)" :title="p.hint" @click="addPreset(p.key)"><Plus class="h-3.5 w-3.5" aria-hidden /> {{ p.name }}<span v-if="p.groupSize > 1 && !p.sizeEditable" class="text-xs text-mute">({{ p.groupSize }})</span></button></li>
        </ul>
      </template>
      <UiAppButton v-else variant="soft" @click="addCustom"><Plus class="h-4 w-4" aria-hidden /> Add custom tier</UiAppButton>
    </div>

    <p v-if="!tiers.length" class="mt-5 rounded-2xl bg-tint p-4 text-sm text-mute">No tiers yet. Add at least one to sell tickets.</p>
    <ul class="mt-5 space-y-4">
      <li v-for="t in tiers" :key="t.uid" class="rounded-3xl bg-grp p-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <template v-if="t.preset === 'custom'">
              <label :for="`n-${t.uid}`" class="text-xs font-semibold text-mute">Tier name</label>
              <input :id="`n-${t.uid}`" v-model="t.name" :class="[inputCls, touched && nameErr(t) ? 'border-bad' : '']" placeholder="e.g. Squad, Birthday table, Backstage" />
              <p v-if="touched && nameErr(t)" class="mt-1 text-xs text-bad">{{ nameErr(t) }}</p>
            </template>
            <p v-else class="flex items-center gap-2 font-display text-lg font-bold">{{ t.name }} <span class="inline-flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 font-sans text-xs font-medium text-mute"><Lock class="h-3 w-3" aria-hidden /> General tier</span></p>
          </div>
          <button type="button" class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-bad-tint hover:text-bad" :aria-label="`Remove ${t.name || 'tier'}`" @click="remove(t.uid)"><Trash2 class="h-4 w-4" aria-hidden /></button>
        </div>
        <div class="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div><label :for="`g-${t.uid}`" class="flex items-center gap-1 text-xs font-semibold text-mute"><Users class="h-3 w-3" aria-hidden /> People per ticket</label>
            <input :id="`g-${t.uid}`" type="number" min="1" max="50" :value="t.groupSize" :disabled="t.preset !== 'custom' && t.preset !== 'table'" :class="[inputCls, 'disabled:bg-tint disabled:text-mute']" @input="t.groupSize = Math.max(1, Math.min(50, num($event)))" /></div>
          <div><label :for="`p-${t.uid}`" class="text-xs font-semibold text-mute">Price per ticket (₦)</label>
            <input :id="`p-${t.uid}`" type="number" min="0" step="500" :value="t.price" :class="inputCls" @input="t.price = num($event)" /></div>
          <div><label :for="`c-${t.uid}`" class="text-xs font-semibold text-mute">Tickets to sell</label>
            <input :id="`c-${t.uid}`" type="number" min="1" :value="t.capacity" :class="inputCls" @input="t.capacity = Math.max(1, num($event))" /></div>
          <div><label :for="`m-${t.uid}`" class="text-xs font-semibold text-mute">Max per order</label>
            <input :id="`m-${t.uid}`" type="number" min="1" max="20" :value="t.maxPerOrder" :class="inputCls" @input="t.maxPerOrder = Math.max(1, Math.min(20, num($event)))" /></div>
        </div>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p class="text-mute"><template v-if="t.price === 0"><span class="font-semibold text-ok">Free ticket.</span> Guests still add name and email. </template><template v-if="t.groupSize > 1 && t.price > 0">That's {{ naira(Math.round(t.price / t.groupSize)) }} per person. </template>Admits {{ t.capacity * t.groupSize }} people in total. <template v-if="t.groupSize > 1">The buyer adds every guest's name and email.</template></p>
          <button type="button" class="inline-flex items-center gap-1.5 font-semibold text-brand-ink hover:underline" @click="suggest(t)"><Lightbulb class="h-4 w-4" aria-hidden /> Suggest a price</button>
        </div>
        <UiCollapse v-if="sugg[t.uid]" id="price-suggestion" class="mt-3" title="Price suggestion" ai :hint="sugg[t.uid]!.price ? naira(sugg[t.uid]!.price!) : 'No suggestion'">
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm"><p class="flex items-center gap-2 font-semibold"><UiAiLabel /> {{ sugg[t.uid]!.price ? naira(sugg[t.uid]!.price!) : 'No suggestion' }}</p><UiAppButton v-if="sugg[t.uid]!.price" variant="night" @click="useSuggestion(t)">Use this price</UiAppButton></div>
          <p class="mt-1 text-sm text-mute">{{ sugg[t.uid]!.note }}</p>
          <ul v-if="sugg[t.uid]!.comparables.length" class="mt-2 divide-y divide-line text-sm">
            <li v-for="c in sugg[t.uid]!.comparables" :key="c.event + c.tier" class="flex justify-between gap-3 py-1.5"><span class="min-w-0 truncate">{{ c.event }} · {{ c.tier }}</span><span class="tabular shrink-0">{{ naira(c.perPerson) }} / person</span></li>
          </ul>
        </UiCollapse>
      </li>
    </ul>

    <dl v-if="tiers.length" class="mt-5 grid grid-cols-3 gap-3 rounded-3xl p-4 text-center" :class="limit && totals.people > limit ? 'bg-bad-tint' : 'bg-grp'">
      <div><dt class="text-xs text-mute">Tickets</dt><dd class="tabular font-display text-xl font-bold">{{ totals.tickets }}</dd></div>
      <div><dt class="text-xs text-mute">People{{ limit ? ` (room: ${limit})` : '' }}</dt><dd class="tabular font-display text-xl font-bold" :class="limit && totals.people > limit ? 'text-bad' : ''">{{ totals.people }}</dd></div>
      <div><dt class="text-xs text-mute">If all sold</dt><dd class="tabular font-display text-xl font-bold">{{ naira(totals.max) }}</dd></div>
    </dl>
  </div>
</template>
