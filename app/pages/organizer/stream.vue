<script setup lang="ts">
import { Link2, Link2Off, Radio } from 'lucide-vue-next'
definePageMeta({ layout: 'organizer' })
useHead({ title: 'Stream hub · Lykpass' })
const org = useOrganizer()
const list = useOrgEvents()
const online = computed(() => list.value.filter((e) => e.format !== 'in-person'))
const sourceOptions = [{ value: 'lykluk' as const, label: 'Lykluk Live', hint: 'Join from the ticket' }, { value: 'external' as const, label: 'External link', hint: 'Fallback stream' }]
const consent = ref(false)
const showLink = ref(false)
const s = (slug: string, e: (typeof list.value)[number]) => (org.value.streams[slug] ??= streamDefaults(e))
const link = () => { org.value.lyklukLinked = true; showLink.value = false; consent.value = false }
const unlink = () => { org.value.lyklukLinked = false; for (const k in org.value.streams) org.value.streams[k]!.scheduled = false }
const inputCls = 'mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-2.5 text-sm focus:border-brand focus:outline-none'
</script>

<template>
  <div>
    <h1 class="font-display text-4xl font-extrabold">Stream hub</h1>
    <p class="mt-1 max-w-2xl text-mute">Run online and hybrid events with Lykluk Live. Ticket holders join from their ticket, and only valid tickets get access.</p>

    <section class="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-panel)] p-5 ring-1 sm:p-6" :class="org.lyklukLinked ? 'bg-ok-tint ring-ok/30' : 'bg-tint ring-line'" aria-labelledby="ly">
      <div><h2 id="ly" class="flex items-center gap-2 font-display text-xl font-bold"><component :is="org.lyklukLinked ? Link2 : Link2Off" class="h-5 w-5" aria-hidden /> Lykluk creator account</h2>
        <p class="mt-1 text-sm text-mute">{{ org.lyklukLinked ? 'Linked. You can schedule streams for your online events. You can unlink any time.' : 'Not linked. Link once, with your consent, to schedule streams from here.' }}</p></div>
      <UiAppButton v-if="!org.lyklukLinked" @click="showLink = true">Link Lykluk account</UiAppButton>
      <UiAppButton v-else variant="outline" @click="unlink">Unlink</UiAppButton>
    </section>

    <p v-if="!online.length" class="mt-8 rounded-2xl bg-tint p-6 text-mute">You have no online or hybrid events yet. Choose Online or Hybrid when you <NuxtLink to="/organizer/new" class="font-semibold text-brand-ink underline">create an event</NuxtLink>.</p>

    <ul class="mt-8 space-y-6">
      <li v-for="e in online" :key="e.id" class="rounded-[var(--radius-panel)] bg-grp p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div><p class="font-display text-xl font-bold">{{ e.title }}</p><p class="text-sm text-mute">{{ fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }) }} · {{ fmtTime(e.startsAt) }}–{{ fmtTime(e.endsAt) }}</p></div>
          <UiStatusBadge :status="e.status" />
        </div>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <div><label :for="`src-${e.id}`" class="text-xs font-semibold text-mute">Stream source</label>
            <UiAppSelect :id="`src-${e.id}`" v-model="s(e.slug, e).source" :options="sourceOptions" label="Stream source" size="sm" class="mt-1" /></div>
          <div><label :for="`fb-${e.id}`" class="text-xs font-semibold text-mute">Fallback stream link</label>
            <input :id="`fb-${e.id}`" v-model="s(e.slug, e).fallbackLink" :class="[inputCls, s(e.slug, e).fallbackLink && !/^https:\/\//.test(s(e.slug, e).fallbackLink) ? 'border-bad' : '']" placeholder="https://, released only to valid ticket holders" /><p v-if="s(e.slug, e).fallbackLink && !/^https:\/\//.test(s(e.slug, e).fallbackLink)" class="mt-1 text-xs text-bad">Use a secure link that starts with https://</p></div>
          <div><label :for="`jo-${e.id}`" class="text-xs font-semibold text-mute">Join opens (minutes before start)</label><input :id="`jo-${e.id}`" v-model.number="s(e.slug, e).joinOpens" type="number" min="0" :class="inputCls" /></div>
          <div><label :for="`rp-${e.id}`" class="text-xs font-semibold text-mute">Replay window (days, 0 = no replay)</label><input :id="`rp-${e.id}`" v-model.number="s(e.slug, e).replayDays" type="number" min="0" :class="inputCls" /></div>
          <div><label :for="`sl-${e.id}`" class="text-xs font-semibold text-mute">Simultaneous sessions per ticket</label><input :id="`sl-${e.id}`" v-model.number="s(e.slug, e).sessionLimit" type="number" min="1" :class="inputCls" /></div>
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-night p-4 text-white">
          <div><p class="flex items-center gap-2 font-semibold"><Radio class="h-4 w-4 text-brand" aria-hidden /> {{ s(e.slug, e).scheduled ? 'Stream scheduled' : 'Not scheduled' }}</p>
            <p class="text-xs text-mute-on-ink">Health, start and end show here once the stream is scheduled. Live joins: — · Peak viewers: —</p></div>
          <UiAppButton v-if="s(e.slug, e).source === 'lykluk'" :disabled="!org.lyklukLinked || s(e.slug, e).scheduled" @click="s(e.slug, e).scheduled = true">{{ s(e.slug, e).scheduled ? 'Scheduled' : org.lyklukLinked ? 'Schedule on Lykluk' : 'Link account first' }}</UiAppButton>
          <span v-else class="text-sm text-mute-on-ink">Using your external link</span>
        </div>
        <p class="mt-3 text-xs text-mute">Lykluk gifts and in-stream sales stay in Lykluk and are not part of your Lykpass ticket revenue.</p>
      </li>
    </ul>

    <div v-if="showLink" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="lk-h" @click.self="showLink = false">
      <div class="w-full max-w-md rounded-t-[2rem] bg-surface p-6 shadow-lift sm:rounded-[2rem]">
        <h2 id="lk-h" class="font-display text-2xl font-bold">Link your Lykluk account</h2>
        <p class="mt-2 text-sm text-mute">Lykpass shares only a user reference, display name, ticket validity and event identifiers with Lykluk. No payment details, bank data or ID documents. You can unlink any time. This prototype simulates the sign-in.</p>
        <label class="mt-4 flex items-start gap-3 text-sm"><input v-model="consent" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> I agree to share this limited data with Lykluk.</label>
        <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="showLink = false">Cancel</UiAppButton><UiAppButton block :disabled="!consent" @click="link">Link account</UiAppButton></div>
      </div>
    </div>
  </div>
</template>
