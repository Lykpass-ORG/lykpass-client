<script setup lang="ts">
import { events, categories } from '~/data/events'
import { bookingBlock, cancelEvent, isOver, shownStatus, moderationCheck, moderationText, patchEvent } from '~/composables/useEventOps'
import { ChevronLeft, Copy, Lock, PauseCircle, PlayCircle, ShieldAlert, TriangleAlert, XCircle } from 'lucide-vue-next'
import type { Category } from '~/types'

definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
const orgPath = useOrgPath()
const route = useRoute()
const org = useOrganizer()
const orders = useOrders()
const toast = useToast()
const orgId = useCurrentOrganizerId()
const ev = computed(() => events.find((e) => e.slug === String(route.params.slug) && e.organizer.id === orgId.value))
useHead(() => ({ title: `${ev.value?.title ?? t('org.event.fallbackTitle')} · ${t('org.event.manage')} · Lykpass` }))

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
const catOpts = computed(() => categories.map((c) => ({ value: c as Category, label: categoryLabel(c as Category) })))
const startAt = computed(() => (f.date ? new Date(`${f.date}T${f.start}:00+01:00`) : null))
const endAt = computed(() => { if (!f.date || !startAt.value) return null; const e = new Date(`${f.date}T${f.end}:00+01:00`); return e < startAt.value ? new Date(e.getTime() + 86400000) : e })
const rescheduled = computed(() => !!ev.value && !!startAt.value && (startAt.value.getTime() !== new Date(ev.value.startsAt).getTime() || endAt.value?.getTime() !== new Date(ev.value.endsAt).getTime()))
const ack = ref(false)
const touched = ref(false)
const errs = computed(() => {
  const e: string[] = []
  if (!f.title.trim()) e.push(t('org.event.err.title'))
  if (f.description.trim().length < 20) e.push(t('org.event.err.description'))
  if (ev.value?.format !== 'online' && (!f.venue.trim() || !f.city.trim())) e.push(t('org.event.err.venue'))
  if (!startAt.value || !endAt.value) e.push(t('org.event.err.date'))
  else if (rescheduled.value && startAt.value.getTime() < Date.now()) e.push(t('org.event.err.future'))
  else if (endAt.value <= startAt.value) e.push(t('org.event.err.end'))
  if (rescheduled.value && sold.value > 0 && !ack.value) e.push(t('org.event.err.ack'))
  return e
})
/** The API refused or couldn't be reached: say why, in the user's language. */
const fail = (err: unknown) => toast.push(isApiError(err) && err.message ? err.message : t('auth.err.network'), { tone: 'bad' })
const busy = ref(false)
const save = async () => {
  touched.value = true
  const e = ev.value
  if (!e || errs.value.length || busy.value) return
  busy.value = true
  const patch = { title: f.title.trim(), summary: f.summary.trim() || f.title.trim(), description: f.description.trim(), category: f.category, ageGuidance: f.ageGuidance, refundPolicy: f.refundPolicy, image: f.image, venue: e.format === 'online' ? e.venue : f.venue.trim(), address: e.format === 'online' ? e.address : f.address.trim(), city: e.format === 'online' ? e.city : f.city.trim(), startsAt: startAt.value!.toISOString(), endsAt: endAt.value!.toISOString() }
  const wasReview = e.moderation && e.moderation.state !== 'clear'
  const toastKey = rescheduled.value && sold.value > 0 ? 'org.event.toast.rescheduled' : 'org.event.toast.saved'
  try {
    await patchEvent(e.slug, patch)
    const now = ev.value
    if (wasReview && now) {
      const m = moderationCheck(now)
      await patchEvent(now.slug, { moderation: m.state === 'clear' ? { ...m, decidedAt: new Date().toISOString(), note: 'Cleared automatically after edits' } : m })
      toast.push(m.state === 'clear' ? t('org.event.toast.live') : t('org.event.toast.review'))
    } else toast.push(t(toastKey))
    touched.value = false; ack.value = false
  } catch (err) { fail(err) } finally { busy.value = false }
}

/* Tiers: price can change (new sales only), capacity can only grow, structure is locked once tickets sell. */
const edits = reactive<Record<string, { price: number; add: number }>>({})
watch(ev, (e) => { if (e) for (const t of e.tiers) edits[t.id] ??= { price: t.price, add: 0 } }, { immediate: true })
const tierDirty = computed(() => !!ev.value?.tiers.some((t) => edits[t.id] && (edits[t.id]!.price !== t.price || edits[t.id]!.add > 0)))
const saveTiers = async () => {
  const e = ev.value
  if (!e || busy.value) return
  const ed: Record<string, { price?: number; capacityAdd?: number }> = {}
  for (const t of e.tiers) { const x = edits[t.id]; if (!x) continue; if (x.price !== t.price || x.add > 0) ed[t.id] = { price: x.price, capacityAdd: x.add || undefined } }
  busy.value = true
  try {
    await patchEvent(e.slug, {}, ed)
    for (const t of ev.value?.tiers ?? []) edits[t.id] = { price: t.price, add: 0 }
    toast.push(t('org.event.toast.tiers'))
  } catch (err) { fail(err) } finally { busy.value = false }
}

/* Pause, cancel, duplicate */
const dlg = ref<'pause' | 'cancel' | null>(null)
const typed = ref('')
const paid = computed(() => orders.value.filter((o) => o.eventSlug === ev.value?.slug && o.status === 'paid').length)
const togglePause = async () => {
  if (!ev.value || busy.value) return
  const p = !ev.value.salesPaused
  busy.value = true
  try { await patchEvent(ev.value.slug, { salesPaused: p }); dlg.value = null; toast.push(p ? t('org.event.toast.paused') : t('org.event.toast.resumed')) } catch (err) { fail(err) } finally { busy.value = false }
}
const doCancel = async () => {
  if (!ev.value || busy.value || typed.value.trim().toLocaleUpperCase() !== t('org.event.cancel.confirmWord')) return
  busy.value = true
  try { const n = await cancelEvent(ev.value.slug, orders.value); dlg.value = null; typed.value = ''; toast.push(t('org.event.toast.cancelled', { n }, n), { tone: 'warn' }) } catch (err) { fail(err) } finally { busy.value = false }
}
const duplicate = () => {
  const e = ev.value
  if (!e) return
  const snap = { brief: '', d: { title: t('org.event.copyTitle', { title: e.title }), summary: e.summary, description: e.description, category: e.category, tags: e.tags.join(', '), ageGuidance: e.ageGuidance, format: e.format, city: e.city, venue: e.venue, address: e.address, date: '', start: '19:00', end: '22:00', refund: e.refundPolicy, streamSource: e.stream?.source ?? 'lykluk', fallbackLink: '', replayDays: e.stream?.replayDays ?? 0, joinOpens: e.stream?.joinOpensMinutesBefore ?? 30, image: e.image }, aiDrafted: false, mode: 'standard', tiers: e.tiers.map((t, i) => ({ uid: `dup-${i}`, name: t.name, preset: t.preset, groupSize: t.groupSize, price: t.price, capacity: t.capacity, maxPerOrder: t.maxPerOrder, description: t.description })), step: 1, venueCap: null, at: Date.now() }
  try { localStorage.setItem('org:draft', JSON.stringify(snap)) } catch { /* private mode */ }
  navigateTo(orgPath('/organizer/new'))
}
const inputCls = 'mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3 field-draw focus:outline-none'
const num = (e: Event) => Math.max(0, Math.floor(Number((e.target as HTMLInputElement).value) || 0))
</script>

<template>
  <div v-if="!ev" class="mx-auto mt-16 max-w-md py-6 text-center"><BrandBoris :size="72" class="mx-auto" /><h2 class="mt-4 font-display text-2xl font-semibold">{{ t('org.event.notFound') }}</h2><p class="mt-1 text-mute">{{ t('org.event.notFoundText') }}</p><UiAppButton :to="orgPath('/organizer')" class="mt-6">{{ t('org.event.backToDashboard') }}</UiAppButton></div>

  <div v-else class="max-w-4xl space-y-8">
    <div>
      <NuxtLink :to="orgPath('/organizer')" class="inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:opacity-70"><ChevronLeft class="h-4 w-4" aria-hidden /> {{ t('org.nav.dashboard') }}</NuxtLink>
      <div class="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0"><h2 class="font-display text-3xl font-semibold">{{ ev.title }}</h2><p class="mt-1 text-mute">{{ fmtDate(ev.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }) }} · {{ t('org.event.soldOf', { sold: fmtNumber(sold), total: fmtNumber(capacityOf(ev)) }) }}</p></div>
        <div class="flex flex-wrap items-center gap-2"><UiStatusBadge :status="shownStatus(ev)" /><span v-if="ev.salesPaused" class="rounded-tag bg-warn-tint px-2.5 py-1 text-xs font-semibold text-warn">{{ t('org.event.salesPaused') }}</span><UiAppButton v-if="!ev.moderation || ev.moderation.state === 'clear'" :to="orgPath(`/events/${ev.slug}`)" variant="outline">{{ t('org.event.viewPublic') }}</UiAppButton></div>
      </div>
    </div>

    <div v-if="ev.moderation && ev.moderation.state !== 'clear'" class="flex items-start gap-3 rounded-panel p-4" :class="ev.moderation.state === 'in-review' ? 'bg-warn-tint text-warn' : 'bg-bad-tint text-bad'" role="status">
      <ShieldAlert class="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div class="text-sm"><p class="font-semibold">{{ ev.moderation.state === 'in-review' ? t('org.event.inReview') : t('org.event.rejected') }}</p><ul class="mt-1 list-disc pl-5"><li v-for="r in ev.moderation.reasons" :key="r">{{ moderationText(r) }}</li></ul><p v-if="ev.moderation.note" class="mt-1">{{ t('org.event.reviewerNote', { note: moderationText(ev.moderation.note) }) }}</p><p class="mt-1">{{ t('org.event.fixAndSave') }}</p></div>
    </div>
    <p v-if="over" class="flex items-start gap-2 rounded-card bg-surface ring-1 ring-sep p-4 text-sm"><TriangleAlert class="mt-0.5 h-4 w-4 shrink-0 text-mute" aria-hidden /> {{ ev.status === 'cancelled' ? t('org.event.closedCancelled') : t('org.event.closedEnded') }}</p>

    <section class="rounded-card bg-surface ring-1 ring-sep p-4 sm:p-6" aria-labelledby="det-h">
      <h3 id="det-h" class="font-display text-xl font-semibold">{{ t('org.event.details') }}</h3>
      <fieldset :disabled="over" class="mt-4 space-y-4 disabled:opacity-60">
        <div><label for="m-t" class="text-sm font-medium">{{ t('org.event.f.title') }}</label><input id="m-t" v-model="f.title" :class="inputCls" /></div>
        <div><label for="m-s" class="text-sm font-medium">{{ t('org.event.f.summary') }}</label><input id="m-s" v-model="f.summary" :class="inputCls" /></div>
        <div><label for="m-d" class="text-sm font-medium">{{ t('org.event.f.description') }}</label><textarea id="m-d" v-model="f.description" rows="5" :class="inputCls" /></div>
        <div class="grid gap-4 sm:grid-cols-2"><div><label class="text-sm font-medium">{{ t('org.event.f.category') }}</label><UiAppSelect v-model="f.category" :options="catOpts" :label="t('org.event.f.category')" class="mt-1.5" /></div><div><label for="m-a" class="text-sm font-medium">{{ t('org.event.f.age') }}</label><input id="m-a" v-model="f.ageGuidance" :class="inputCls" /></div></div>
        <div v-if="ev.format !== 'online'" class="grid gap-4 sm:grid-cols-2"><div><label for="m-v" class="text-sm font-medium">{{ t('org.event.f.venue') }}</label><input id="m-v" v-model="f.venue" :class="inputCls" /></div><div><label for="m-c" class="text-sm font-medium">{{ t('org.event.f.city') }}</label><input id="m-c" v-model="f.city" :class="inputCls" /></div><div class="sm:col-span-2"><label for="m-ad" class="text-sm font-medium">{{ t('org.event.f.address') }}</label><input id="m-ad" v-model="f.address" :class="inputCls" /></div></div>
        <div class="grid gap-4 sm:grid-cols-3"><div><label class="text-sm font-medium">{{ t('org.event.f.date') }}</label><UiAppDatePicker v-model="f.date" :min="todayIso" :label="t('org.event.f.eventDate')" class="mt-1.5" /></div><div><label class="text-sm font-medium">{{ t('org.event.f.starts') }}</label><UiAppTimePicker v-model="f.start" :label="t('org.event.f.startTime')" class="mt-1.5" /></div><div><label class="text-sm font-medium">{{ t('org.event.f.ends') }}</label><UiAppTimePicker v-model="f.end" :label="t('org.event.f.endTime')" class="mt-1.5" /></div></div>
        <div><label for="m-r" class="text-sm font-medium">{{ t('org.event.f.refund') }}</label><input id="m-r" v-model="f.refundPolicy" :class="inputCls" /><p v-if="sold > 0" class="mt-1 text-xs text-mute">{{ t('org.event.refundNote') }}</p></div>
        <label v-if="rescheduled && sold > 0" class="flex items-start gap-3 rounded-card bg-warn-tint p-3.5 text-sm text-warn"><input v-model="ack" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> {{ t('org.event.rescheduleAck', { n: fmtNumber(sold) }, sold) }}</label>
        <ul v-if="touched && errs.length" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in errs" :key="e">{{ e }}</li></ul>
        <UiAppButton size="lg" :disabled="busy" @click="save">{{ t('org.event.saveChanges') }}</UiAppButton>
      </fieldset>
    </section>

    <section class="rounded-card bg-surface ring-1 ring-sep p-4 sm:p-6" aria-labelledby="tiers-h">
      <h3 id="tiers-h" class="font-display text-xl font-semibold">{{ t('org.event.tickets') }}</h3>
      <p class="mt-1 text-sm text-mute">{{ t('org.event.ticketsIntro') }}</p>
      <ul class="mt-4 space-y-3">
        <li v-for="x in ev.tiers" :key="x.id" class="rounded-card bg-surface py-4 sm:p-4">
          <div class="flex flex-wrap items-center justify-between gap-2"><p class="font-semibold">{{ x.name }}<span v-if="x.groupSize > 1" class="font-normal text-mute"> · {{ t('org.event.admits', { n: x.groupSize }) }}</span></p><p class="tabular text-sm text-mute">{{ t('org.event.tierSold', { sold: fmtNumber(x.capacity - x.remaining), total: fmtNumber(x.capacity) }) }}</p></div>
          <p v-if="x.capacity - x.remaining > 0" class="mt-1 flex items-center gap-1.5 text-xs text-mute"><Lock class="h-3 w-3 shrink-0" aria-hidden /> {{ t('org.event.locked') }}</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label :for="`p-${x.id}`" class="text-xs font-medium text-mute">{{ t('org.event.price', { currency: currencySymbol(ev.currency) }) }}</label><input :id="`p-${x.id}`" type="number" min="0" step="500" :value="edits[x.id]?.price" :class="inputCls" :disabled="over" @input="edits[x.id]!.price = num($event)" /></div>
            <div><label :for="`a-${x.id}`" class="text-xs font-medium text-mute">{{ t('org.event.addCapacity') }}</label><input :id="`a-${x.id}`" type="number" min="0" :value="edits[x.id]?.add" :class="inputCls" :disabled="over" @input="edits[x.id]!.add = num($event)" /></div>
          </div>
        </li>
      </ul>
      <UiAppButton class="mt-4" :disabled="!tierDirty || over || busy" @click="saveTiers">{{ t('org.event.saveTickets') }}</UiAppButton>
    </section>

    <section class="rounded-card bg-surface ring-1 ring-sep p-4 sm:p-6" aria-labelledby="act-h">
      <h3 id="act-h" class="font-display text-xl font-semibold">{{ t('org.event.actions') }}</h3>
      <div class="mt-4 divide-y divide-sep">
        <div class="flex flex-wrap items-center justify-between gap-3 py-3"><div class="max-w-md"><p class="font-semibold">{{ t('org.event.dup.title') }}</p><p class="text-sm text-mute">{{ t('org.event.dup.text') }}</p></div><UiAppButton variant="outline" @click="duplicate"><Copy class="h-4 w-4" aria-hidden /> {{ t('org.event.dup.button') }}</UiAppButton></div>
        <div class="flex flex-wrap items-center justify-between gap-3 py-3"><div class="max-w-md"><p class="font-semibold">{{ ev.salesPaused ? t('org.event.pause.resumeTitle') : t('org.event.pause.pauseTitle') }}</p><p class="text-sm text-mute">{{ ev.salesPaused ? t('org.event.pause.resumeText') : t('org.event.pause.pauseText') }}</p></div><UiAppButton variant="outline" :disabled="over" @click="dlg = 'pause'"><component :is="ev.salesPaused ? PlayCircle : PauseCircle" class="h-4 w-4" aria-hidden /> {{ ev.salesPaused ? t('org.event.pause.resume') : t('org.event.pause.pause') }}</UiAppButton></div>
        <div class="flex flex-wrap items-center justify-between gap-3 py-3"><div class="max-w-md"><p class="font-semibold text-bad">{{ t('org.event.cancel.title') }}</p><p class="text-sm text-mute">{{ t('org.event.cancel.text') }}</p></div><UiAppButton variant="outline" :disabled="over" class="!text-bad" @click="dlg = 'cancel'"><XCircle class="h-4 w-4" aria-hidden /> {{ t('org.event.cancel.button') }}</UiAppButton></div>
      </div>
    </section>

    <Teleport to="body">
      <div v-if="dlg" class="fixed inset-0 z-[85] grid place-items-end bg-night/50 backdrop-blur-sm sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="dg-h" @click.self="dlg = null">
        <div class="w-full max-w-md rounded-t-panel bg-surface p-6 shadow-lift sm:rounded-panel">
          <template v-if="dlg === 'pause'"><h2 id="dg-h" class="font-display text-2xl font-semibold">{{ ev.salesPaused ? t('org.event.pause.resumeQ') : t('org.event.pause.pauseQ') }}</h2><p class="mt-2 text-sm text-mute">{{ ev.salesPaused ? t('org.event.pause.resumeDlg') : t('org.event.pause.pauseDlg') }}</p><div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null">{{ t('org.event.pause.notNow') }}</UiAppButton><UiAppButton block @click="togglePause">{{ ev.salesPaused ? t('org.event.pause.resume') : t('org.event.pause.pauseSales') }}</UiAppButton></div></template>
          <template v-else>
            <h2 id="dg-h" class="font-display text-2xl font-semibold text-bad">{{ t('org.event.cancel.q', { title: ev.title }) }}</h2>
            <p class="mt-2 text-sm text-mute">{{ t('org.event.cancel.dlg', { n: paid }, paid) }}</p>
            <label for="cx" class="mt-4 block text-sm font-medium">{{ t('org.event.cancel.type', { word: t('org.event.cancel.confirmWord') }) }}</label><input id="cx" v-model="typed" data-autofocus autocomplete="off" :class="inputCls" />
            <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null; typed = ''">{{ t('org.event.cancel.keep') }}</UiAppButton><UiAppButton block :disabled="typed.trim().toLocaleUpperCase() !== t('org.event.cancel.confirmWord')" class="!bg-bad !text-white" @click="doCancel">{{ t('org.event.cancel.button') }}</UiAppButton></div>
          </template>
        </div>
      </div>
    </Teleport>
  </div>
</template>
