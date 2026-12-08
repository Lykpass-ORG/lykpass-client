<script setup lang="ts">
import { events, categories } from '~/data/events'
import { bookingBlock, cancelEvent, isOver, moderationCheck, patchEvent } from '~/composables/useEventOps'
import { ChevronLeft, Copy, Lock, PauseCircle, PlayCircle, ShieldAlert, TriangleAlert, XCircle } from 'lucide-vue-next'
import type { Category } from '~/types'

definePageMeta({ layout: 'organizer' })
const route = useRoute()
const org = useOrganizer()
const orders = useOrders()
const toast = useToast()
const ev = computed(() => events.find((e) => e.slug === String(route.params.slug) && e.organizer.name === ORG_NAME))
useHead(() => ({ title: `${ev.value?.title ?? 'Event'} · Manage · Lykpass` }))

const lagos = (iso: string) => ({
  date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date(iso)),
  time: new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)),
})
const f = reactive({ title: '', summary: '', description: '', category: 'Music' as Category, ageGuidance: '', refundPolicy: '', image: '', venue: '', address: '', city: '', date: '', start: '19:00', end: '22:00' })
const load = () => {
  const e = ev.value
  if (!e) return
  const s = lagos(e.startsAt), en = lagos(e.endsAt)
  Object.assign(f, { title: e.title, summary: e.summary, description: e.description, category: e.category, ageGuidance: e.ageGuidance, refundPolicy: e.refundPolicy, image: e.image, venue: e.venue, address: e.address, city: e.city, date: s.date, start: s.time, end: en.time })
}
onMounted(load)
watch(() => ev.value?.slug, load)

const sold = computed(() => (ev.value ? soldOf(ev.value) : 0))
const over = computed(() => !!ev.value && isOver(ev.value))
const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
const catOpts = categories.map((c) => ({ value: c as Category, label: c }))
const startAt = computed(() => (f.date ? new Date(`${f.date}T${f.start}:00+01:00`) : null))
const endAt = computed(() => { if (!f.date || !startAt.value) return null; const e = new Date(`${f.date}T${f.end}:00+01:00`); return e < startAt.value ? new Date(e.getTime() + 86400000) : e })
const rescheduled = computed(() => !!ev.value && !!startAt.value && (startAt.value.getTime() !== new Date(ev.value.startsAt).getTime() || endAt.value?.getTime() !== new Date(ev.value.endsAt).getTime()))
const ack = ref(false)
const touched = ref(false)
const errs = computed(() => {
  const e: string[] = []
  if (!f.title.trim()) e.push('Add a title')
  if (f.description.trim().length < 20) e.push('Describe the event (at least a sentence)')
  if (ev.value?.format !== 'online' && (!f.venue.trim() || !f.city.trim())) e.push('Add the venue and city')
  if (!startAt.value || !endAt.value) e.push('Pick a date')
  else if (rescheduled.value && startAt.value.getTime() < Date.now()) e.push('A new date has to be in the future')
  else if (endAt.value <= startAt.value) e.push('End time must be different from the start')
  if (rescheduled.value && sold.value > 0 && !ack.value) e.push('Confirm that ticket holders will be told about the new time')
  return e
})
const save = () => {
  touched.value = true
  const e = ev.value
  if (!e || errs.value.length) return
  const patch = { title: f.title.trim(), summary: f.summary.trim() || f.title.trim(), description: f.description.trim(), category: f.category, ageGuidance: f.ageGuidance, refundPolicy: f.refundPolicy, image: f.image, venue: e.format === 'online' ? e.venue : f.venue.trim(), address: e.format === 'online' ? e.address : f.address.trim(), city: e.format === 'online' ? e.city : f.city.trim(), startsAt: startAt.value!.toISOString(), endsAt: endAt.value!.toISOString() }
  const wasReview = e.moderation && e.moderation.state !== 'clear'
  patchEvent(e.slug, patch)
  if (wasReview) {
    const m = moderationCheck(e)
    patchEvent(e.slug, { moderation: m.state === 'clear' ? { ...m, decidedAt: new Date().toISOString(), note: 'Cleared automatically after edits' } : m })
    toast.push(m.state === 'clear' ? 'Saved. Your event is live again.' : 'Saved and sent back for review.')
  } else toast.push(rescheduled.value && sold.value > 0 ? 'Saved. Ticket holders will be emailed the new time (simulated).' : 'Changes saved.')
  touched.value = false; ack.value = false
}

/* Tiers: price can change (new sales only), capacity can only grow, structure is locked once tickets sell. */
const edits = reactive<Record<string, { price: number; add: number }>>({})
watch(ev, (e) => { if (e) for (const t of e.tiers) edits[t.id] ??= { price: t.price, add: 0 } }, { immediate: true })
const tierDirty = computed(() => !!ev.value?.tiers.some((t) => edits[t.id] && (edits[t.id]!.price !== t.price || edits[t.id]!.add > 0)))
const saveTiers = () => {
  const e = ev.value
  if (!e) return
  const ed: Record<string, { price?: number; capacityAdd?: number }> = {}
  for (const t of e.tiers) { const x = edits[t.id]; if (!x) continue; if (x.price !== t.price || x.add > 0) ed[t.id] = { price: x.price, capacityAdd: x.add || undefined } }
  patchEvent(e.slug, {}, ed)
  for (const t of e.tiers) edits[t.id] = { price: t.price, add: 0 }
  toast.push('Tickets updated. New prices apply to new sales only.')
}

/* Pause, cancel, duplicate */
const dlg = ref<'pause' | 'cancel' | null>(null)
const typed = ref('')
const paid = computed(() => orders.value.filter((o) => o.eventSlug === ev.value?.slug && o.status === 'paid').length)
const togglePause = () => { if (!ev.value) return; const p = !ev.value.salesPaused; patchEvent(ev.value.slug, { salesPaused: p }); dlg.value = null; toast.push(p ? 'Sales paused. Existing tickets stay valid.' : 'Sales resumed.') }
const doCancel = () => { if (!ev.value || typed.value.trim().toUpperCase() !== 'CANCEL') return; const n = cancelEvent(ev.value.slug, orders.value); dlg.value = null; typed.value = ''; toast.push(`Event cancelled. ${n} order${n === 1 ? '' : 's'} moved to refund requests for an admin to decide.`, { tone: 'warn' }) }
const duplicate = () => {
  const e = ev.value
  if (!e) return
  const snap = { brief: '', d: { title: `${e.title} (copy)`, summary: e.summary, description: e.description, category: e.category, tags: e.tags.join(', '), ageGuidance: e.ageGuidance, format: e.format, city: e.city, venue: e.venue, address: e.address, date: '', start: '19:00', end: '22:00', refund: e.refundPolicy, streamSource: e.stream?.source ?? 'lykluk', fallbackLink: '', replayDays: e.stream?.replayDays ?? 0, joinOpens: e.stream?.joinOpensMinutesBefore ?? 30, image: e.image }, aiDrafted: false, mode: 'standard', tiers: e.tiers.map((t, i) => ({ uid: `dup-${i}`, name: t.name, preset: t.preset, groupSize: t.groupSize, price: t.price, capacity: t.capacity, maxPerOrder: t.maxPerOrder, description: t.description })), step: 1, venueCap: null, at: Date.now() }
  try { localStorage.setItem('org:draft', JSON.stringify(snap)) } catch { /* private mode */ }
  navigateTo('/organizer/new')
}
const inputCls = 'mt-1.5 w-full rounded-[14px] border border-line bg-paper px-4 py-3 focus:border-brand focus:outline-none'
const num = (e: Event) => Math.max(0, Math.floor(Number((e.target as HTMLInputElement).value) || 0))
</script>

<template>
  <div v-if="!ev" class="mx-auto mt-16 max-w-md rounded-[28px] bg-grp p-10 text-center"><BrandBoris :size="72" class="mx-auto" /><h2 class="mt-4 font-display text-2xl font-bold">Event not found</h2><p class="mt-1 text-mute">It may belong to another organizer or no longer exist.</p><UiAppButton to="/organizer" class="mt-6">Back to dashboard</UiAppButton></div>

  <div v-else class="max-w-4xl space-y-8">
    <div>
      <NuxtLink to="/organizer" class="inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:opacity-70"><ChevronLeft class="h-4 w-4" aria-hidden /> Dashboard</NuxtLink>
      <div class="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0"><h2 class="font-display text-3xl font-bold tracking-tight">{{ ev.title }}</h2><p class="mt-1 text-mute">{{ fmtDate(ev.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }) }} · {{ sold }} of {{ capacityOf(ev) }} tickets sold</p></div>
        <div class="flex flex-wrap items-center gap-2"><UiStatusBadge :status="ev.status" /><span v-if="ev.salesPaused" class="rounded-full bg-warn-tint px-2.5 py-1 text-xs font-semibold text-warn">Sales paused</span><UiAppButton v-if="!ev.moderation || ev.moderation.state === 'clear'" :to="`/events/${ev.slug}`" variant="outline">View public page</UiAppButton></div>
      </div>
    </div>

    <div v-if="ev.moderation && ev.moderation.state !== 'clear'" class="flex items-start gap-3 rounded-[20px] p-4" :class="ev.moderation.state === 'in-review' ? 'bg-warn-tint text-warn' : 'bg-bad-tint text-bad'" role="status">
      <ShieldAlert class="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div class="text-sm"><p class="font-semibold">{{ ev.moderation.state === 'in-review' ? 'This event is in review and isn\'t public yet.' : 'This event was rejected.' }}</p><ul class="mt-1 list-disc pl-5"><li v-for="r in ev.moderation.reasons" :key="r">{{ r }}</li></ul><p v-if="ev.moderation.note" class="mt-1">Reviewer note: {{ ev.moderation.note }}</p><p class="mt-1">Edit the details below and save to send it back for review.</p></div>
    </div>
    <p v-if="over" class="flex items-start gap-2 rounded-[20px] bg-grp p-4 text-sm"><TriangleAlert class="mt-0.5 h-4 w-4 shrink-0 text-mute" aria-hidden /> This event {{ ev.status === 'cancelled' ? 'was cancelled' : 'has ended' }}, so editing is closed.</p>

    <section class="rounded-[20px] bg-grp p-5 sm:p-6" aria-labelledby="det-h">
      <h3 id="det-h" class="font-display text-xl font-bold">Details</h3>
      <fieldset :disabled="over" class="mt-4 space-y-4 disabled:opacity-60">
        <div><label for="m-t" class="text-sm font-semibold">Title</label><input id="m-t" v-model="f.title" :class="inputCls" /></div>
        <div><label for="m-s" class="text-sm font-semibold">One-line summary</label><input id="m-s" v-model="f.summary" :class="inputCls" /></div>
        <div><label for="m-d" class="text-sm font-semibold">Description</label><textarea id="m-d" v-model="f.description" rows="5" :class="inputCls" /></div>
        <div class="grid gap-4 sm:grid-cols-2"><div><label class="text-sm font-semibold">Category</label><UiAppSelect v-model="f.category" :options="catOpts" label="Category" class="mt-1.5" /></div><div><label for="m-a" class="text-sm font-semibold">Age guidance</label><input id="m-a" v-model="f.ageGuidance" :class="inputCls" /></div></div>
        <div v-if="ev.format !== 'online'" class="grid gap-4 sm:grid-cols-2"><div><label for="m-v" class="text-sm font-semibold">Venue</label><input id="m-v" v-model="f.venue" :class="inputCls" /></div><div><label for="m-c" class="text-sm font-semibold">City</label><input id="m-c" v-model="f.city" :class="inputCls" /></div><div class="sm:col-span-2"><label for="m-ad" class="text-sm font-semibold">Address</label><input id="m-ad" v-model="f.address" :class="inputCls" /></div></div>
        <div class="grid gap-4 sm:grid-cols-3"><div><label class="text-sm font-semibold">Date</label><UiAppDatePicker v-model="f.date" :min="todayIso" label="Event date" class="mt-1.5" /></div><div><label class="text-sm font-semibold">Starts</label><UiAppTimePicker v-model="f.start" label="Start time" class="mt-1.5" /></div><div><label class="text-sm font-semibold">Ends</label><UiAppTimePicker v-model="f.end" label="End time" class="mt-1.5" /></div></div>
        <div><label for="m-r" class="text-sm font-semibold">Refund policy</label><input id="m-r" v-model="f.refundPolicy" :class="inputCls" /><p v-if="sold > 0" class="mt-1 text-xs text-mute">Changing this only applies to new buyers. People who already bought keep the policy they agreed to.</p></div>
        <label v-if="rescheduled && sold > 0" class="flex items-start gap-3 rounded-2xl bg-warn-tint p-3.5 text-sm text-warn"><input v-model="ack" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> You're changing the date or time with {{ sold }} tickets sold. Ticket holders are emailed the new time and may ask for refunds.</label>
        <ul v-if="touched && errs.length" class="rounded-2xl bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in errs" :key="e">{{ e }}</li></ul>
        <UiAppButton size="lg" @click="save">Save changes</UiAppButton>
      </fieldset>
    </section>

    <section class="rounded-[20px] bg-grp p-5 sm:p-6" aria-labelledby="tiers-h">
      <h3 id="tiers-h" class="font-display text-xl font-bold">Tickets</h3>
      <p class="mt-1 text-sm text-mute">You can change a price (new sales only) and add capacity. You can't lower capacity below what's sold, or change the name or people per ticket once tickets have sold.</p>
      <ul class="mt-4 space-y-3">
        <li v-for="t in ev.tiers" :key="t.id" class="rounded-2xl bg-surface p-4">
          <div class="flex flex-wrap items-center justify-between gap-2"><p class="font-semibold">{{ t.name }}<span v-if="t.groupSize > 1" class="font-normal text-mute"> · admits {{ t.groupSize }}</span></p><p class="tabular text-sm text-mute">{{ t.capacity - t.remaining }} sold of {{ t.capacity }}</p></div>
          <p v-if="t.capacity - t.remaining > 0" class="mt-1 flex items-center gap-1.5 text-xs text-mute"><Lock class="h-3 w-3" aria-hidden /> Name and people per ticket are locked because tickets have sold.</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label :for="`p-${t.id}`" class="text-xs font-semibold text-mute">Price per ticket (₦)</label><input :id="`p-${t.id}`" type="number" min="0" step="500" :value="edits[t.id]?.price" :class="inputCls" :disabled="over" @input="edits[t.id]!.price = num($event)" /></div>
            <div><label :for="`a-${t.id}`" class="text-xs font-semibold text-mute">Add capacity (tickets)</label><input :id="`a-${t.id}`" type="number" min="0" :value="edits[t.id]?.add" :class="inputCls" :disabled="over" @input="edits[t.id]!.add = num($event)" /></div>
          </div>
        </li>
      </ul>
      <UiAppButton class="mt-4" :disabled="!tierDirty || over" @click="saveTiers">Save tickets</UiAppButton>
    </section>

    <section class="rounded-[20px] bg-grp p-5 sm:p-6" aria-labelledby="act-h">
      <h3 id="act-h" class="font-display text-xl font-bold">Actions</h3>
      <div class="mt-4 divide-y divide-sep">
        <div class="flex flex-wrap items-center justify-between gap-3 py-3"><div class="max-w-md"><p class="font-semibold">Duplicate this event</p><p class="text-sm text-mute">Start a new draft with the same details and tickets. Pick a new date.</p></div><UiAppButton variant="outline" @click="duplicate"><Copy class="h-4 w-4" aria-hidden /> Duplicate</UiAppButton></div>
        <div class="flex flex-wrap items-center justify-between gap-3 py-3"><div class="max-w-md"><p class="font-semibold">{{ ev.salesPaused ? 'Resume ticket sales' : 'Pause ticket sales' }}</p><p class="text-sm text-mute">{{ ev.salesPaused ? 'Buyers can book again.' : 'Stops new bookings and removes it from search. Existing tickets stay valid.' }}</p></div><UiAppButton variant="outline" :disabled="over" @click="dlg = 'pause'"><component :is="ev.salesPaused ? PlayCircle : PauseCircle" class="h-4 w-4" aria-hidden /> {{ ev.salesPaused ? 'Resume' : 'Pause' }}</UiAppButton></div>
        <div class="flex flex-wrap items-center justify-between gap-3 py-3"><div class="max-w-md"><p class="font-semibold text-bad">Cancel this event</p><p class="text-sm text-mute">Stops sales and moves every paid order to a refund request. An admin decides each refund.</p></div><UiAppButton variant="outline" :disabled="over" class="!text-bad" @click="dlg = 'cancel'"><XCircle class="h-4 w-4" aria-hidden /> Cancel event</UiAppButton></div>
      </div>
    </section>

    <Teleport to="body">
      <div v-if="dlg" class="fixed inset-0 z-[85] grid place-items-end bg-night/50 backdrop-blur-sm sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="dg-h" @click.self="dlg = null">
        <div class="w-full max-w-md rounded-t-[28px] bg-surface p-6 shadow-lift sm:rounded-[28px]">
          <template v-if="dlg === 'pause'"><h2 id="dg-h" class="font-display text-2xl font-bold">{{ ev.salesPaused ? 'Resume sales?' : 'Pause sales?' }}</h2><p class="mt-2 text-sm text-mute">{{ ev.salesPaused ? 'The event comes back in search and people can book.' : 'Nobody can book while paused, and it disappears from search. People who already have tickets are not affected.' }}</p><div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null">Not now</UiAppButton><UiAppButton block @click="togglePause">{{ ev.salesPaused ? 'Resume' : 'Pause sales' }}</UiAppButton></div></template>
          <template v-else>
            <h2 id="dg-h" class="font-display text-2xl font-bold text-bad">Cancel {{ ev.title }}?</h2>
            <p class="mt-2 text-sm text-mute">This can't be undone. Sales stop and {{ paid }} paid order{{ paid === 1 ? '' : 's' }} on this device move to refund requests. Refunds are approved by an admin and paid through the payment provider, per your refund policy. Ticket holders are told by email.</p>
            <label for="cx" class="mt-4 block text-sm font-semibold">Type CANCEL to confirm</label><input id="cx" v-model="typed" data-autofocus autocomplete="off" :class="inputCls" />
            <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null; typed = ''">Keep event</UiAppButton><UiAppButton block :disabled="typed.trim().toUpperCase() !== 'CANCEL'" class="!bg-bad !text-white" @click="doCancel">Cancel event</UiAppButton></div>
          </template>
        </div>
      </div>
    </Teleport>
  </div>
</template>
