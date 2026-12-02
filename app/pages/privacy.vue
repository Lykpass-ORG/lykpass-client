<script setup lang="ts">
import { Download, Plus, RotateCcw, Trash2, X } from 'lucide-vue-next'
import { categories, events } from '~/data/events'

useHead({ title: 'Privacy and AI data · Lykpass' })
const p = usePrivacy()
const orders = useOrders()
const newInterest = ref('')
const toast = ref('')
const flash = (m: string) => { toast.value = m; setTimeout(() => (toast.value = ''), 3500) }
const suggested = computed(() => [...categories.map((c) => c.toLowerCase()), 'jazz', 'afrobeats', 'brunch'].filter((i) => !p.value.interests.includes(i)).slice(0, 8))
const add = (i: string) => { const v = i.trim().toLowerCase(); if (v && !p.value.interests.includes(v)) p.value.interests.push(v); newInterest.value = '' }
const remove = (i: string) => (p.value.interests = p.value.interests.filter((x) => x !== i))
const setPers = (on: boolean) => { p.value.personalization = on; if (!on) flash('Personalization is off. Your feed is now the same for everyone, starting now.') }
const resetProfile = () => { p.value.interests = []; flash('Interest profile reset.') }
const exportData = () => {
  const data = { exportedAt: new Date().toISOString(), consent: { personalization: p.value.personalization, reminders: p.value.reminders }, interests: p.value.interests, aiConversations: 'Support chat is kept in this browser session only in the prototype.', orders: orders.value.map((o) => ({ id: o.id, event: o.eventSlug, tier: o.tierName, status: o.status })) }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = 'lykpass-my-ai-data.json'
  a.click()
  URL.revokeObjectURL(a.href)
}
const capOpts = [1, 2, 3, 5].map((n) => ({ value: n, label: `${n} per week` }))
const cap = computed({ get: () => p.value.reminderCap ?? 2, set: (v: number) => (p.value.reminderCap = v) })
/** What reminders would be sent for upcoming tickets, with the weekly cap and quiet hours (10pm to 7am) applied. */
const reminders = computed(() => {
  const out: { id: string; title: string; kind: string; at: Date; moved: boolean }[] = []
  for (const o of orders.value) {
    const e = events.find((x) => x.slug === o.eventSlug)
    if (!e || o.status !== 'paid' || new Date(e.startsAt) < new Date()) continue
    const start = new Date(e.startsAt)
    const add = (kind: string, ms: number) => { let at = new Date(start.getTime() - ms); const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', hour12: false }).format(at)); let moved = false; if (h >= 22 || h < 7) { moved = true; at = new Date(at.getTime() + (h >= 22 ? 24 - h + 7 : 7 - h) * 3600000) } if (at > new Date()) out.push({ id: `${o.id}-${kind}`, title: e.title, kind, at, moved }) }
    add('24 hours before', 86400000); add('2 hours before', 7200000)
    if (e.stream) add('Join live opens', e.stream.joinOpensMinutesBefore * 60000)
  }
  out.sort((a, b) => +a.at - +b.at)
  const week = Date.now() + 7 * 86400000
  let inWeek = 0
  return out.map((r) => { const counts = +r.at <= week; if (counts) inWeek++; return { ...r, held: counts && inWeek > cap.value } })
})
const confirmDelete = ref(false)
const deleteAll = () => { p.value = { personalization: false, reminders: false, interests: [], chatRetention: false }; confirmDelete.value = false; flash('Your AI interaction data and interest profile were deleted.') }
const toggleCls = (on: boolean) => on ? 'bg-brand' : 'bg-line'
</script>

<template>
  <div class="mx-auto max-w-3xl px-5 pt-10 sm:px-8">
    <h1 class="font-display text-4xl font-extrabold">Privacy and AI data</h1>
    <p class="mt-2 text-mute">Search always works without any of this. Personalization is opt-in, and you can switch it off or delete everything at any time.</p>
    <p v-if="toast" class="mt-4 rounded-2xl bg-ok-tint p-3 text-sm text-ok" role="status">{{ toast }}</p>

    <section class="mt-8 space-y-4" aria-labelledby="consent-h">
      <h2 id="consent-h" class="font-display text-2xl font-bold">Consent</h2>
      <div class="flex items-start justify-between gap-4 rounded-3xl bg-surface p-5 ring-1 ring-line">
        <div><p class="font-semibold">Personalized picks</p><p class="mt-1 text-sm text-mute">Use your interests, saved events, past attendance and coarse location (city only) to rank your home feed. Each pick explains why it's shown.</p></div>
        <button type="button" role="switch" :aria-checked="p.personalization" aria-label="Personalized picks" class="relative h-8 w-14 shrink-0 rounded-full transition-colors" :class="toggleCls(p.personalization)" @click="setPers(!p.personalization)"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform" :class="p.personalization ? 'translate-x-6' : ''" /></button>
      </div>
      <div class="flex items-start justify-between gap-4 rounded-3xl bg-surface p-5 ring-1 ring-line">
        <div><p class="font-semibold">Smart reminders</p><p class="mt-1 text-sm text-mute">Timing and content picked from the event type and your preferences, by email or push, within frequency caps. Unsubscribe any time.</p></div>
        <button type="button" role="switch" :aria-checked="p.reminders" aria-label="Smart reminders" class="relative h-8 w-14 shrink-0 rounded-full transition-colors" :class="toggleCls(p.reminders)" @click="p.reminders = !p.reminders"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform" :class="p.reminders ? 'translate-x-6' : ''" /></button>
      </div>
    </section>

    <section v-if="p.reminders" class="mt-10" aria-labelledby="rem-h">
      <div class="flex flex-wrap items-center justify-between gap-3"><h2 id="rem-h" class="font-display text-2xl font-bold">Your reminders</h2><div class="w-44"><UiAppSelect v-model="cap" :options="capOpts" label="Reminder cap" size="sm" /></div></div>
      <p class="mt-1 text-sm text-mute">At most {{ cap }} a week. Nothing between 10pm and 7am. Turn the switch above off and they stop right away.</p>
      <ul v-if="reminders.length" class="mt-4 overflow-hidden rounded-[var(--radius-panel)] bg-tint"><li v-for="(r, i) in reminders" :key="r.id" class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm" :class="i ? 'border-t border-line' : ''"><span class="min-w-0"><span class="block font-semibold">{{ r.title }}</span><span class="text-mute">{{ r.kind }} · {{ fmtDate(r.at.toISOString(), { weekday: 'short', day: 'numeric', month: 'short' }) }}, {{ fmtTime(r.at.toISOString()) }}<template v-if="r.moved"> (moved out of quiet hours)</template></span></span><span v-if="r.held" class="rounded-full bg-warn-tint px-2.5 py-1 text-xs font-semibold text-warn">Held back by your cap</span></li></ul>
      <p v-else class="mt-4 rounded-2xl bg-tint p-4 text-sm text-mute">No reminders yet. When you book an upcoming event, the ones we'd send show here.</p>
    </section>

    <section class="mt-10" aria-labelledby="prof-h">
      <div class="flex items-center justify-between"><h2 id="prof-h" class="font-display text-2xl font-bold">Your interest profile</h2>
        <button type="button" class="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink hover:underline disabled:opacity-40" :disabled="!p.interests.length" @click="resetProfile"><RotateCcw class="h-4 w-4" aria-hidden /> Reset</button></div>
      <p v-if="!p.personalization" class="mt-2 text-sm text-mute">Personalization is off, so these aren't used. You can still edit them.</p>
      <ul class="mt-4 flex min-h-10 flex-wrap gap-2">
        <li v-for="i in p.interests" :key="i" class="inline-flex items-center gap-1.5 rounded-full bg-tint py-1.5 pl-3.5 pr-2 text-sm font-medium">{{ i }}<button type="button" class="grid h-6 w-6 place-items-center rounded-full hover:bg-tint-2" :aria-label="`Remove ${i}`" @click="remove(i)"><X class="h-3.5 w-3.5" aria-hidden /></button></li>
        <li v-if="!p.interests.length" class="text-sm text-mute">Nothing here yet. Add what you like.</li>
      </ul>
      <form class="mt-4 flex gap-2" @submit.prevent="add(newInterest)">
        <label for="int" class="sr-only">Add an interest</label>
        <input id="int" v-model="newInterest" class="min-w-0 flex-1 rounded-full border border-line bg-surface px-5 py-3 focus:border-brand focus:outline-none" placeholder="e.g. jazz, comedy, brunch" />
        <UiAppButton type="submit" variant="night"><Plus class="h-4 w-4" aria-hidden /> Add</UiAppButton>
      </form>
      <ul class="mt-3 flex flex-wrap gap-2"><li v-for="s in suggested" :key="s"><button type="button" class="rounded-full border border-line px-3 py-1.5 text-sm hover:bg-tint" @click="add(s)">+ {{ s }}</button></li></ul>
    </section>

    <section class="mt-10 rounded-[var(--radius-panel)] bg-tint p-6" aria-labelledby="data-h">
      <h2 id="data-h" class="font-display text-2xl font-bold">Your AI interaction data</h2>
      <p class="mt-2 text-sm text-mute">Chats with Boron are kept briefly to improve answers and are then deleted or anonymized. Names, emails and payment details are never put into AI prompts.</p>
      <div class="mt-4 flex flex-wrap gap-2">
        <UiAppButton variant="night" @click="exportData"><Download class="h-4 w-4" aria-hidden /> Export my data</UiAppButton>
        <UiAppButton variant="outline" @click="confirmDelete = true"><Trash2 class="h-4 w-4" aria-hidden /> Delete my AI data</UiAppButton>
      </div>
      <div v-if="confirmDelete" class="mt-4 rounded-2xl bg-surface p-4 ring-1 ring-bad" role="alertdialog">
        <p class="font-semibold">Delete your interest profile and AI interaction data?</p>
        <p class="mt-1 text-sm text-mute">This can't be undone. Your tickets and orders are not affected.</p>
        <div class="mt-3 flex gap-2"><UiAppButton @click="deleteAll">Yes, delete</UiAppButton><UiAppButton variant="soft" @click="confirmDelete = false">Cancel</UiAppButton></div>
      </div>
    </section>
  </div>
</template>
