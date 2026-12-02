<script setup lang="ts">
import { events } from '~/data/events'
import { isPublic } from '~/composables/useEventOps'
import { Heart } from 'lucide-vue-next'
useHead({ title: 'Saved events · Lykpass' })
const saved = useSaved()
const list = computed(() => saved.value.map((s) => events.find((e) => e.slug === s)).filter((e): e is NonNullable<typeof e> => !!e && isPublic(e)))
const gone = computed(() => saved.value.length - list.value.length)
const ended = (e: { endsAt: string; status: string }) => ['ended', 'cancelled'].includes(e.status) || new Date(e.endsAt) < new Date()
const upcoming = computed(() => list.value.filter((e) => !ended(e)))
const past = computed(() => list.value.filter(ended))
const prune = () => { saved.value = list.value.map((e) => e.slug) }
</script>

<template>
  <div class="mx-auto max-w-[78rem] px-5 pt-10 sm:px-8">
    <h1 class="font-display text-4xl font-extrabold">Saved events</h1>
    <p class="mt-1 text-mute">Events you've kept for later. They help pick what you see on the home page, if you've turned that on.</p>
    <p v-if="gone" class="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-warn-tint p-3.5 text-sm text-warn" role="status">{{ gone }} saved event{{ gone === 1 ? ' is' : 's are' }} no longer available (removed or under review). <button type="button" class="font-semibold underline" @click="prune">Clear {{ gone === 1 ? 'it' : 'them' }}</button></p>
    <div v-if="!list.length" class="mx-auto mt-10 max-w-md rounded-[var(--radius-panel)] bg-tint p-10 text-center"><Heart class="mx-auto h-10 w-10 text-brand" aria-hidden /><h2 class="mt-4 font-display text-2xl font-bold">Nothing saved yet</h2><p class="mt-2 text-mute">Tap the heart on an event to keep it here.</p><UiAppButton to="/events" class="mt-6">Find events</UiAppButton></div>
    <template v-else>
      <div v-if="upcoming.length" class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"><EventCard v-for="e in upcoming" :key="e.id" :event="e" /></div>
      <template v-if="past.length"><h2 class="mt-12 font-display text-2xl font-bold">Past and cancelled</h2><div class="mt-4 grid gap-6 opacity-70 sm:grid-cols-2 lg:grid-cols-3"><EventCard v-for="e in past" :key="e.id" :event="e" /></div></template>
    </template>
  </div>
</template>
