<script setup lang="ts">
import { ArrowDown, ArrowUp, Plus, Trash2, UsersRound } from 'lucide-vue-next'
import type { EventLineupItem } from '~/types'
/**
 * The people on the bill, one card each: a picture on the left (tap it to add one), name and role
 * beside it, and a quiet row underneath to reorder or remove. The order here is the order on the
 * event page. With nobody yet, one wide button says what the section is for.
 */
const people = defineModel<EventLineupItem[]>({ required: true })
defineProps<{ disabled?: boolean }>()
const { t } = useI18n()
const id = useId()
const photos = ref<{ choose: () => void; remove: () => void }[]>([])
const full = computed(() => people.value.length >= EVENT_LIMITS.lineup)
const who = (p: EventLineupItem) => p.name.trim() || t('orgEvents.extras.lineup.one')
const add = async () => {
  if (full.value) return
  people.value.push({ name: '', role: '', photoKey: null, photoUrl: null })
  await nextTick()
  document.getElementById(`${id}-n-${people.value.length - 1}`)?.focus()
}
const move = (i: number, by: number) => {
  const to = i + by
  if (to < 0 || to >= people.value.length) return
  const [p] = people.value.splice(i, 1)
  people.value.splice(to, 0, p!)
}
const input = 'w-full min-w-0 rounded-ctl border border-line bg-paper px-3 py-2.5 field-draw focus:outline-none'
const icon = 'grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute transition-colors hover:bg-tint hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent'
</script>

<template>
  <div>
    <button v-if="!people.length" type="button" class="flex w-full min-w-0 items-center gap-4 rounded-card border-2 border-dashed border-line p-4 text-left transition-colors hover:border-brand hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" @click="add">
      <span class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-tint-2 text-ink" aria-hidden="true"><UsersRound class="h-5 w-5" :stroke-width="1.75" /></span>
      <span class="min-w-0"><span class="block font-semibold [overflow-wrap:anywhere]">{{ t('orgEvents.extras.lineup.add') }}</span><span class="block text-sm text-mute [overflow-wrap:anywhere]">{{ t('orgEvents.extras.lineup.emptyHint') }}</span></span>
    </button>

    <TransitionGroup v-else tag="ol" name="lineup" class="space-y-3">
      <li v-for="(p, i) in people" :key="i" class="rounded-card bg-surface p-3 ring-1 ring-sep sm:p-4">
        <div class="flex min-w-0 items-start gap-3 sm:gap-4">
          <div class="flex w-20 shrink-0 flex-col items-center gap-1.5">
            <OrgEventLineupPhoto :ref="(el: any) => { if (el) photos[i] = el }" v-model:photo-key="p.photoKey" v-model:photo-url="p.photoUrl" :name="p.name" :disabled="disabled" />
            <button type="button" class="max-w-full rounded-tag px-1 text-center text-xs font-semibold text-brand-ink [overflow-wrap:anywhere] hover:underline disabled:opacity-60" :disabled="disabled" tabindex="-1" aria-hidden="true" @click="photos[i]?.choose()">{{ p.photoUrl ? t('orgEvents.extras.lineup.photoReplaceShort') : t('orgEvents.extras.lineup.photoAddShort') }}</button>
          </div>
          <div class="min-w-0 flex-1 space-y-2">
            <div><label :for="`${id}-n-${i}`" class="sr-only">{{ t('orgEvents.extras.lineup.name') }}</label><input :id="`${id}-n-${i}`" v-model="p.name" :maxlength="EVENT_LIMITS.person" :class="[input, 'font-semibold']" :placeholder="t('orgEvents.extras.lineup.name')" autocomplete="off" enterkeyhint="next"></div>
            <div><label :for="`${id}-r-${i}`" class="sr-only">{{ t('orgEvents.extras.lineup.role') }}</label><input :id="`${id}-r-${i}`" v-model="p.role" :maxlength="EVENT_LIMITS.person" :class="[input, 'text-sm']" :placeholder="t('orgEvents.extras.lineup.rolePh')" autocomplete="off" enterkeyhint="done"></div>
          </div>
        </div>
        <div class="-mb-1 mt-2 flex min-w-0 items-center gap-1 border-t border-line pt-2">
          <span class="tabular grid h-6 min-w-6 place-items-center rounded-full bg-tint-2 px-1.5 text-xs font-semibold text-ink-2" aria-hidden="true">{{ i + 1 }}</span>
          <button v-if="p.photoUrl && !disabled" type="button" class="ml-1 min-w-0 truncate rounded-tag px-1.5 py-1 text-xs font-medium text-mute hover:text-bad" @click="photos[i]?.remove()">{{ t('orgEvents.extras.lineup.photoRemoveLong') }}</button>
          <span class="flex-1" />
          <button type="button" :class="icon" :disabled="i === 0" :aria-label="t('orgEvents.tier.moveUp', { name: who(p) })" @click="move(i, -1)"><ArrowUp class="h-4 w-4" aria-hidden /></button>
          <button type="button" :class="icon" :disabled="i === people.length - 1" :aria-label="t('orgEvents.tier.moveDown', { name: who(p) })" @click="move(i, 1)"><ArrowDown class="h-4 w-4" aria-hidden /></button>
          <button type="button" :class="[icon, 'hover:!bg-bad-tint hover:!text-bad']" :aria-label="t('orgEvents.extras.remove', { what: who(p) })" @click="people.splice(i, 1)"><Trash2 class="h-4 w-4" aria-hidden /></button>
        </div>
      </li>
    </TransitionGroup>

    <button v-if="people.length" type="button" class="mt-3 flex w-full items-center justify-center gap-2 rounded-card border-2 border-dashed border-line px-4 py-3 font-semibold transition-colors hover:border-brand hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50" :disabled="full" @click="add"><Plus class="h-4 w-4" aria-hidden />{{ t('orgEvents.extras.lineup.addAnother') }}</button>
  </div>
</template>

<style scoped>
.lineup-move { transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1); }
.lineup-enter-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.lineup-enter-from { opacity: 0; transform: translateY(6px); }
.lineup-leave-active { display: none; }
@media (prefers-reduced-motion: reduce) { .lineup-move, .lineup-enter-active { transition: none; } }
</style>
