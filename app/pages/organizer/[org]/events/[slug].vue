<script setup lang="ts">
import { ChevronLeft, Copy, ExternalLink, EyeOff, Info, Link2, Lock, PauseCircle, PlayCircle, Plus, Rocket, Save, Trash2, TriangleAlert, Undo2, XCircle } from 'lucide-vue-next'
import type { DraftTier } from '~/composables/useCopilot'

definePageMeta({ layout: 'organizer' })
const { t, locale } = useI18n()
const orgPath = useOrgPath()
const localePath = useLocalePath()
const route = useRoute()
const store = useMyEvents()
const actions = useEventActions()
const toast = useToast()
const { confirm } = useConfirm()

// Found by its link the first time, then followed by id: saving a new link must not lose the page.
const id = ref<string | null>(null)
const ev = computed(() => (id.value ? store.byId(id.value) : store.find(String(route.params.slug))))
watch(ev, (e) => { if (e && !id.value) id.value = e.id }, { immediate: true })
/* Only this event is read. One opened or changed a moment ago is shown at once and read again behind it. */
const opening = ref<'loading' | 'ready' | 'error'>('loading')
const openEvent = async () => {
  opening.value = 'loading'
  try {
    let typed = true
    const e = await store.open(String(route.params.slug), () => { typed = unsaved.value })
    opening.value = 'ready'
    // Forms nobody has typed in follow what was just read; typed ones are left alone.
    if (e && !typed && !busy.value) { resetForm(); resetTiers() }
  } catch { opening.value = 'error' }
}
watch(store.orgId, (org) => { if (org) void openEvent() }, { immediate: true })
useHead(() => ({ title: `${ev.value?.title ?? t('org.event.fallbackTitle')} · ${t('org.event.manage')} · Lykpass` }))

const state = computed(() => (ev.value ? orgEventState(ev.value) : 'draft'))
const sold = computed(() => (ev.value ? soldOf(ev.value) : 0))
const total = computed(() => (ev.value ? capacityOf(ev.value) : 0))
const isDraft = computed(() => ev.value?.status === 'draft')
/** A cancelled event can't be changed any more (the API refuses). */
const locked = computed(() => ev.value?.status === 'cancelled')
const busy = computed(() => !!actions.busy.value || saving.value || savingTiers.value || uploading.value)

/* ---- details ---- */
const f = reactive(blankEventForm())
const touched = ref(false)
const ack = ref(false)
const saving = ref(false)
const fieldErrs = ref<Record<string, string>>({})
const resetForm = () => { if (ev.value) { Object.assign(f, formFromEvent(ev.value)); touched.value = false; ack.value = false; fieldErrs.value = {} } }
const diff = computed(() => (ev.value ? changedFields(eventBody(formFromEvent(ev.value)), eventBody(f)) : {}))
const dirty = computed(() => Object.keys(diff.value).length > 0)
const rescheduled = computed(() => 'starts_at' in diff.value || 'ends_at' in diff.value || 'timezone' in diff.value)
const problems = computed(() => fieldProblems(f, { strict: !isDraft.value, mustBeFuture: !isDraft.value && 'starts_at' in diff.value }))
const errs = computed(() => {
  const e = [...new Set(Object.values(problems.value))]
  if (rescheduled.value && sold.value > 0 && !ack.value) e.push(t('org.event.err.ack'))
  return e
})
/** What is shown next to the fields: the API's answers, and our own checks once saving was tried. */
const errors = computed(() => {
  const out: Record<string, string> = touched.value ? { ...problems.value } : {}
  for (const [k, v] of Object.entries(fieldErrs.value)) if (v) out[k] = v
  return out
})
/* The country can change while no ticket is sold. The currency follows it: prices keep their numbers. */
const { countries } = useCountries()
useEventZone(f, () => (ev.value ? { country: ev.value.country, format: ev.value.format, timezone: ev.value.timezone } : null))
const movedTo = computed(() => (ev.value && f.country && f.country !== ev.value.country ? f.country : ''))
const newCurrency = computed(() => (movedTo.value ? countries.value?.find((c) => c.code === movedTo.value)?.currency ?? '' : ''))
const newCountryName = computed(() => {
  if (!movedTo.value) return ''
  try { return new Intl.DisplayNames([locale.value], { type: 'region' }).of(movedTo.value) ?? movedTo.value } catch { return movedTo.value }
})
const refuse = (err: unknown) => {
  if (isApiError(err)) {
    const fields = { ...err.fields }
    if (err.code === 'EVENT_SLUG_TAKEN') fields.slug = err.message
    if (err.code === 'EVENT_TIMEZONE_MISMATCH') fields.timezone = err.message
    // A ticket was sold in the meantime (or the country closed): say so where the country is picked.
    if ((err.code === 'EVENT_HAS_SALES' || err.code === 'COUNTRY_NOT_FOUND') && 'country' in diff.value) fields.country = err.message
    fieldErrs.value = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.split('.')[0]!, v]))
  }
  actions.fail(err)
}
watch(() => f.slug, () => { if (fieldErrs.value.slug) fieldErrs.value = { ...fieldErrs.value, slug: '' } })
watch(() => f.country, () => { if (fieldErrs.value.country) fieldErrs.value = { ...fieldErrs.value, country: '' } })
const save = async () => {
  touched.value = true
  const e = ev.value
  if (!e || errs.value.length || busy.value || !dirty.value) return
  const notify = rescheduled.value && sold.value > 0
  if (!(await confirm({ icon: Save, tone: 'neutral', title: t('orgEvents.confirm.save.title'), body: [t(notify ? 'orgEvents.confirm.save.bodyReschedule' : isDraft.value ? 'orgEvents.confirm.save.bodyDraft' : 'orgEvents.confirm.save.body'), ...(movedTo.value && newCurrency.value ? [t('orgEvents.confirm.save.bodyCountry', { country: newCountryName.value, currency: newCurrency.value })] : [])].join(' '), confirmLabel: t('org.event.saveChanges') }))) return
  saving.value = true
  // A new country means a new currency: tickets that aren't being edited are read again in it.
  const ticketsClean = !tiersDirty.value
  try {
    const res = await store.update(e.id, diff.value)
    toast.push(res.message || t('org.event.toast.saved'))
    const reprice = res.event.currency !== e.currency && ticketsClean
    resetForm()
    if (reprice) resetTiers()
    if (res.event.slug !== String(route.params.slug)) await navigateTo(actions.managePath(res.event), { replace: true })
  } catch (err) { refuse(err) } finally { saving.value = false }
}

/* ---- cover picture ---- */
const uploading = ref(false)
const progress = ref(0)
const coverError = ref('')
const pickCover = async (file: Blob) => {
  const e = ev.value
  if (!e || busy.value) return
  if (!isDraft.value && !(await confirm({ icon: Save, tone: 'neutral', title: t('orgEvents.cover.replaceQ'), body: t('orgEvents.cover.replaceBody'), confirmLabel: t('orgEvents.cover.replace') }))) return
  uploading.value = true
  progress.value = 0
  coverError.value = ''
  try { toast.push((await store.uploadCover(e.id, file, (p) => { progress.value = p })).message) }
  catch (err) { coverError.value = isApiError(err) && err.code === 'MEDIA_NOT_CONFIGURED' ? t('orgEvents.cover.notConfigured') : t('orgEvents.cover.failed', { why: apiMessage(err) }) }
  finally { uploading.value = false }
}
const removeCover = async () => {
  const e = ev.value
  if (!e || busy.value) return
  if (!(await confirm({ icon: Trash2, tone: 'bad', title: t('orgEvents.cover.removeQ'), body: t('orgEvents.cover.removeBody'), confirmLabel: t('orgEvents.cover.remove') }))) return
  saving.value = true
  try {
    const res = await store.removeCover(e.id)
    toast.push(res.message)
    f.image = formFromEvent(res.event).image
  } catch (err) { actions.fail(err) } finally { saving.value = false }
}

/* ---- tickets: edited together, saved together ---- */
const tiers = ref<DraftTier[]>([])
const tiersTouched = ref(false)
const savingTiers = ref(false)
const zone = computed(() => ev.value?.timezone ?? 'UTC')
const currency = computed(() => ev.value?.currency ?? 'NGN')
const resetTiers = () => { if (ev.value) { tiers.value = ev.value.tiers.map((x) => tierFromEvent(x, zone.value)); tiersTouched.value = false } }
const tierKey = (list: DraftTier[]) => JSON.stringify(list.map((x) => [x.id ?? '', tierBody(x, currency.value, zone.value)]))
const tiersDirty = computed(() => !!ev.value && tierKey(tiers.value) !== tierKey(ev.value.tiers.map((x) => tierFromEvent(x, zone.value))))
const tierErrs = computed(() => {
  const e = tiersProblems(tiers.value, zone.value)
  if (!isDraft.value && !tiers.value.some((x) => !x.hidden)) e.unshift(t('orgEvents.tier.err.lastVisible'))
  return e
})
const addTier = () => { tiers.value.push(newTier('custom')) }
const removeTier = async (x: DraftTier) => {
  const name = x.name.trim() || t('builder.tiers.fallback')
  if (!(await confirm({ icon: Trash2, tone: 'bad', title: t('orgEvents.tier.removeQ', { name }), body: t(x.id ? 'orgEvents.tier.removeBodySaved' : 'orgEvents.tier.removeBody'), confirmLabel: t('common.remove') }))) return
  tiers.value = tiers.value.filter((y) => y.uid !== x.uid)
}
const moveTier = (i: number, by: number) => {
  const next = [...tiers.value]
  const [x] = next.splice(i, 1)
  if (x) { next.splice(i + by, 0, x); tiers.value = next }
}
const removeBlock = (x: DraftTier) => (x.sold > 0 ? t('orgEvents.tier.why.removeSold', { n: fmtNumber(x.sold) }, x.sold) : '')
const saveTiers = async () => {
  tiersTouched.value = true
  const e = ev.value
  if (!e || tierErrs.value.length || busy.value || !tiersDirty.value) return
  if (!(await confirm({ icon: Save, tone: 'neutral', title: t('orgEvents.confirm.tiers.title'), body: t(sold.value > 0 ? 'orgEvents.confirm.tiers.bodySold' : 'orgEvents.confirm.tiers.body'), confirmLabel: t('org.event.saveTickets') }))) return
  savingTiers.value = true
  try {
    await store.syncTiers(e.id, tiers.value, currency.value, zone.value)
    toast.push(t('org.event.toast.tiers'))
    resetTiers()
  } catch (err) { actions.fail(err) } finally { savingTiers.value = false }
}

// Fill the forms when the event arrives (a deep link loads it first), and again when another event is opened.
watch(() => ev.value?.id, (now) => { if (now) { resetForm(); resetTiers() } }, { immediate: true })

/* ---- actions ---- */
const publicUrl = computed(() => (ev.value ? actions.publicUrl(ev.value) : ''))
const remove = async () => { if (ev.value && await actions.remove(ev.value)) await navigateTo(orgPath('/organizer/events')) }
const ready = computed(() => {
  const miss = new Set(ev.value?.publishBlockers ?? [])
  return [
    { ok: !miss.has('starts_at'), label: t('builder.checklist.futureDate'), hint: t('orgEvents.ready.hint.starts_at') },
    ...(ev.value?.format !== 'online' ? [{ ok: !miss.has('venue') && !miss.has('city'), label: t('builder.checklist.venueCity'), hint: t('orgEvents.ready.hint.venue') }] : []),
    { ok: !miss.has('tiers'), label: t('builder.checklist.tiers'), hint: t('orgEvents.ready.hint.tiers') },
  ]
})
const unsaved = computed(() => dirty.value || tiersDirty.value)

onBeforeRouteLeave(async () => {
  if (!unsaved.value || !ev.value) return true
  return await confirm({ icon: TriangleAlert, tone: 'bad', title: t('orgEvents.confirm.leave.title'), body: t('orgEvents.confirm.leave.body'), confirmLabel: t('orgEvents.confirm.leave.leave'), cancelLabel: t('orgEvents.confirm.leave.stay') })
})
const card = 'min-w-0 rounded-card bg-surface p-4 ring-1 ring-sep sm:p-6'
const sub = 'font-display text-lg font-semibold'
const row = 'flex flex-wrap items-center justify-between gap-3 py-4'
</script>

<template>
  <div v-if="!ev && opening === 'loading'" class="max-w-4xl space-y-4" role="status" :aria-label="t('orgEvents.list.loading')">
    <div class="h-8 w-2/3 animate-pulse rounded-ctl bg-tint" /><div class="h-4 w-1/2 animate-pulse rounded-ctl bg-tint" /><div class="h-64 animate-pulse rounded-card bg-tint" />
  </div>
  <div v-else-if="!ev && opening === 'error'" class="mx-auto mt-16 max-w-md py-6 text-center" role="alert">
    <TriangleAlert class="mx-auto h-10 w-10 text-warn" aria-hidden /><h2 class="mt-4 font-display text-2xl font-semibold">{{ t('orgEvents.list.failed') }}</h2><p class="mt-1 text-mute">{{ t('auth.err.network') }}</p>
    <UiAppButton class="mt-6" @click="openEvent">{{ t('orgEvents.list.retry') }}</UiAppButton>
  </div>
  <div v-else-if="!ev" class="mx-auto mt-16 max-w-md py-6 text-center"><BrandBoris :size="72" class="mx-auto" /><h2 class="mt-4 font-display text-2xl font-semibold">{{ t('org.event.notFound') }}</h2><p class="mt-1 text-mute">{{ t('org.event.notFoundText') }}</p><UiAppButton :to="orgPath('/organizer/events')" class="mt-6">{{ t('orgEvents.manage.back') }}</UiAppButton></div>

  <div v-else class="max-w-4xl space-y-8">
    <div class="min-w-0">
      <NuxtLink :to="orgPath('/organizer/events')" class="-my-2 inline-flex min-h-10 items-center gap-1 text-sm font-medium text-brand-ink hover:opacity-70 active:opacity-70"><ChevronLeft class="h-4 w-4" aria-hidden /> {{ t('orgEvents.manage.back') }}</NuxtLink>
      <div class="mt-3 flex min-w-0 flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <h2 class="font-display text-3xl font-semibold [overflow-wrap:anywhere]">{{ ev.title }}</h2>
          <p class="mt-1 text-mute">{{ fmtEventWhen(ev, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }}<template v-if="placeLabel(ev)"> · {{ placeLabel(ev) }}</template></p>
          <OrgEventStateBadge :event="ev" class="mt-2" />
        </div>
        <div class="flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full">
          <UiAppButton v-if="isDraft" class="max-sm:w-full" :disabled="busy" @click="actions.publish(ev)"><Rocket class="h-4 w-4" aria-hidden />{{ t('orgEvents.actions.publish') }}</UiAppButton>
          <template v-else>
            <UiAppButton variant="soft" class="max-sm:flex-1 max-sm:whitespace-normal" @click="actions.copyLink(ev)"><Link2 class="h-4 w-4" aria-hidden />{{ t('orgEvents.actions.copyLink') }}</UiAppButton>
            <UiAppButton variant="soft" class="max-sm:flex-1 max-sm:whitespace-normal" :to="localePath(`/events/${ev.slug}`)"><ExternalLink class="h-4 w-4" aria-hidden />{{ t('org.event.viewPublic') }}</UiAppButton>
          </template>
        </div>
      </div>
    </div>

    <section v-if="isDraft" class="min-w-0 rounded-panel bg-tint p-5 sm:p-6" aria-labelledby="draft-h">
      <h3 id="draft-h" class="flex items-center gap-2 font-display text-xl font-semibold"><EyeOff class="h-5 w-5 shrink-0" aria-hidden />{{ t('orgEvents.manage.draft.title') }}</h3>
      <p class="mt-1 text-sm text-mute">{{ t('orgEvents.manage.draft.body') }}</p>
      <OrgEventReadiness class="mt-4" :items="ready" />
      <p v-if="unsaved" class="mt-3 text-sm text-warn">{{ t('orgEvents.manage.draft.saveFirst') }}</p>
      <UiAppButton class="mt-4 w-full sm:w-auto" size="lg" :disabled="busy || unsaved || !!ev.publishBlockers?.length" @click="actions.publish(ev)"><Rocket class="h-4 w-4" aria-hidden />{{ t('orgEvents.manage.draft.publish') }}</UiAppButton>
    </section>
    <p v-else-if="locked" class="flex items-start gap-2 rounded-card bg-surface p-4 text-sm ring-1 ring-sep"><TriangleAlert class="mt-0.5 h-4 w-4 shrink-0 text-mute" aria-hidden /> {{ t('org.event.closedCancelled') }}</p>
    <p v-else-if="state === 'ended'" class="flex items-start gap-2 rounded-card bg-surface p-4 text-sm ring-1 ring-sep"><Info class="mt-0.5 h-4 w-4 shrink-0 text-mute" aria-hidden /> {{ t('orgEvents.manage.ended') }}</p>

    <dl v-if="!isDraft" class="grid gap-3 sm:grid-cols-3">
      <div :class="card"><dt class="text-sm text-mute">{{ t('orgEvents.manage.stats.sold') }}</dt><dd class="tabular mt-1 font-display text-2xl font-semibold">{{ fmtNumber(sold) }} <span class="text-base font-normal text-mute">/ {{ fmtNumber(total) }}</span></dd><div class="mt-2 h-1.5 overflow-hidden rounded-full bg-tint" aria-hidden="true"><div class="h-full rounded-full bg-brand" :style="{ width: `${total ? Math.min(100, (sold / total) * 100) : 0}%` }" /></div></div>
      <div :class="card"><dt class="text-sm text-mute">{{ t('orgEvents.manage.stats.gross') }}</dt><dd class="tabular mt-1 font-display text-2xl font-semibold [overflow-wrap:anywhere]">{{ fmtNaira(grossOf(ev), ev.currency) }}</dd></div>
      <div :class="card"><dt class="text-sm text-mute">{{ t('orgEvents.manage.stats.left') }}</dt><dd class="tabular mt-1 font-display text-2xl font-semibold">{{ fmtNumber(Math.max(0, total - sold)) }}</dd></div>
    </dl>

    <section :class="card" aria-labelledby="det-h">
      <h3 id="det-h" class="font-display text-xl font-semibold">{{ t('org.event.details') }}</h3>
      <fieldset :disabled="locked || saving" class="mt-4 min-w-0 space-y-8 disabled:opacity-60">
        <OrgEventBasicsFields :model-value="f" :errors="errors" :format-locked="sold > 0 ? t('orgEvents.manage.formatLocked') : ''" />
        <div>
          <h4 :class="sub">{{ t('builder.steps.where') }}</h4>
          <OrgEventWhereFields class="mt-3" :model-value="f" :errors="errors" :country-locked="sold > 0 ? t('orgEvents.manage.countryLocked') : ''">
            <template #country-note><p v-if="movedTo && newCurrency && tiers.length" class="mt-3 flex items-start gap-2 rounded-card bg-warn-tint p-3.5 text-sm text-warn" role="status"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span class="min-w-0">{{ t('orgEvents.manage.countryChange', { from: ev.currency, to: newCurrency }) }}</span></p></template>
          </OrgEventWhereFields>
        </div>
        <div>
          <h4 :class="sub">{{ t('orgEvents.form.when') }}</h4>
          <OrgEventWhenFields class="mt-1" :model-value="f" :errors="errors" />
        </div>
        <OrgEventStreamFields v-if="f.format !== 'in-person'" :model-value="f" :errors="errors" />
        <OrgEventCoverPicker v-model:image="f.image" :uploaded="ev.hasUploadedCover ? ev.image : null" :uploading="uploading" :progress="progress" :error="coverError" :disabled="locked || busy" @pick="pickCover" @remove-upload="removeCover" />
        <OrgEventStoryFields :model-value="f" :errors="errors" />
        <OrgEventLinkFields :model-value="f" :slug-error="errors.slug" :published="!isDraft" />
        <div>
          <h4 :class="sub">{{ t('orgEvents.extras.title') }}</h4>
          <p class="mb-3 mt-0.5 text-sm text-mute">{{ t('orgEvents.extras.intro') }}</p>
          <OrgEventExtras :model-value="f" :errors="errors" :disabled="locked || saving" />
        </div>
        <div>
          <h4 :class="sub">{{ t('builder.extras.goodToKnow') }}</h4>
          <OrgEventInfoFields class="mt-3" :model-value="f" :errors="errors">
            <template #refund-note><p v-if="sold > 0" class="mt-1 text-xs text-mute">{{ t('org.event.refundNote') }}</p></template>
          </OrgEventInfoFields>
        </div>
        <label v-if="rescheduled && sold > 0" class="flex items-start gap-3 rounded-card bg-warn-tint p-3.5 text-sm text-warn [overflow-wrap:anywhere]"><input v-model="ack" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"> {{ t('org.event.rescheduleAck', { n: fmtNumber(sold) }, sold) }}</label>
        <ul v-if="touched && errs.length" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in errs" :key="e">{{ e }}</li></ul>
      </fieldset>
      <div class="mt-6 flex flex-wrap items-center gap-3">
        <UiAppButton size="lg" class="w-full sm:w-auto" :disabled="locked || busy || !dirty" @click="save">{{ saving ? t('orgEvents.wizard.saving') : t('org.event.saveChanges') }}</UiAppButton>
        <UiAppButton v-if="dirty" variant="ghost" :disabled="busy" @click="resetForm">{{ t('orgEvents.manage.discard') }}</UiAppButton>
        <p class="text-sm text-mute" aria-live="polite">{{ locked ? '' : dirty ? t('orgEvents.manage.unsaved') : t('orgEvents.manage.allSaved') }}</p>
      </div>
    </section>

    <section :class="card" aria-labelledby="tiers-h">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0"><h3 id="tiers-h" class="font-display text-xl font-semibold">{{ t('org.event.tickets') }}</h3><p class="mt-1 text-sm text-mute">{{ t('orgEvents.manage.ticketsIntro') }}</p></div>
        <UiAppButton variant="soft" :disabled="locked || busy || tiers.length >= EVENT_LIMITS.tiers" @click="addTier"><Plus class="h-4 w-4" aria-hidden />{{ t('orgEvents.manage.addTier') }}</UiAppButton>
      </div>
      <p v-if="!tiers.length" class="mt-4 rounded-card bg-tint p-4 text-sm text-mute">{{ t('builder.tiers.empty') }}</p>
      <ul class="mt-4 space-y-4">
        <li v-for="(x, i) in tiers" :key="x.uid">
          <OrgEventTierFields v-model="tiers[i]!" :category="ev.category" :currency="currency" :zone="zone" :others="tiers.filter((y) => y.uid !== x.uid).map((y) => y.name)" :touched="tiersTouched" :disabled="locked || savingTiers"
            :can-up="i > 0" :can-down="i < tiers.length - 1" :remove-block="removeBlock(x)" @remove="removeTier(x)" @up="moveTier(i, -1)" @down="moveTier(i, 1)" />
        </li>
      </ul>
      <p v-if="sold > 0" class="mt-4 flex items-start gap-1.5 text-xs text-mute"><Lock class="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{{ t('orgEvents.manage.soldRules') }}</p>
      <ul v-if="tiersTouched && tierErrs.length" class="mt-4 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in tierErrs" :key="e">{{ e }}</li></ul>
      <div class="mt-6 flex flex-wrap items-center gap-3">
        <UiAppButton size="lg" class="w-full sm:w-auto" :disabled="locked || busy || !tiersDirty" @click="saveTiers">{{ savingTiers ? t('orgEvents.wizard.saving') : t('org.event.saveTickets') }}</UiAppButton>
        <UiAppButton v-if="tiersDirty" variant="ghost" :disabled="busy" @click="resetTiers">{{ t('orgEvents.manage.discard') }}</UiAppButton>
        <p class="text-sm text-mute" aria-live="polite">{{ locked ? '' : tiersDirty ? t('orgEvents.manage.unsaved') : t('orgEvents.manage.allSaved') }}</p>
      </div>
    </section>

    <section :class="card" aria-labelledby="act-h">
      <h3 id="act-h" class="font-display text-xl font-semibold">{{ t('org.event.actions') }}</h3>
      <div class="mt-2 divide-y divide-sep">
        <div :class="row">
          <div class="min-w-0 max-w-md"><p class="font-semibold">{{ t('orgEvents.manage.share.title') }}</p><p class="text-sm text-mute [overflow-wrap:anywhere]">{{ isDraft ? t('orgEvents.manage.share.draft') : publicUrl }}</p></div>
          <UiAppButton variant="outline" class="w-full sm:w-auto" :disabled="isDraft" @click="actions.copyLink(ev)"><Link2 class="h-4 w-4" aria-hidden /> {{ t('orgEvents.actions.copyLink') }}</UiAppButton>
        </div>
        <div v-if="isDraft" :class="row">
          <div class="min-w-0 max-w-md"><p class="font-semibold">{{ t('orgEvents.manage.publish.title') }}</p><p class="text-sm text-mute">{{ actions.publishBlock(ev) || (unsaved ? t('orgEvents.manage.draft.saveFirst') : t('orgEvents.manage.publish.text')) }}</p></div>
          <UiAppButton class="w-full sm:w-auto" :disabled="busy || unsaved || !!ev.publishBlockers?.length" @click="actions.publish(ev)"><Rocket class="h-4 w-4" aria-hidden /> {{ t('orgEvents.actions.publish') }}</UiAppButton>
        </div>
        <div v-else-if="!locked" :class="row">
          <div class="min-w-0 max-w-md"><p class="font-semibold">{{ t('orgEvents.manage.unpublish.title') }}</p><p class="text-sm text-mute">{{ actions.unpublishBlock(ev) || t('orgEvents.manage.unpublish.text') }}</p></div>
          <UiAppButton variant="outline" class="w-full sm:w-auto" :disabled="busy || !!actions.unpublishBlock(ev)" @click="actions.unpublish(ev)"><Undo2 class="h-4 w-4" aria-hidden /> {{ t('orgEvents.actions.unpublish') }}</UiAppButton>
        </div>
        <div :class="row">
          <div class="min-w-0 max-w-md"><p class="font-semibold">{{ ev.salesPaused ? t('org.event.pause.resumeTitle') : t('org.event.pause.pauseTitle') }}</p><p class="text-sm text-mute">{{ actions.pauseBlock(ev) || (ev.salesPaused ? t('org.event.pause.resumeText') : t('org.event.pause.pauseText')) }}</p></div>
          <UiAppButton variant="outline" class="w-full sm:w-auto" :disabled="busy || !!actions.pauseBlock(ev)" @click="actions.togglePause(ev)"><component :is="ev.salesPaused ? PlayCircle : PauseCircle" class="h-4 w-4" aria-hidden /> {{ ev.salesPaused ? t('org.event.pause.resume') : t('org.event.pause.pause') }}</UiAppButton>
        </div>
        <div :class="row">
          <div class="min-w-0 max-w-md"><p class="font-semibold">{{ t('org.event.dup.title') }}</p><p class="text-sm text-mute">{{ t('orgEvents.manage.dupText') }}</p></div>
          <UiAppButton variant="outline" class="w-full sm:w-auto" :disabled="busy" @click="actions.duplicate(ev)"><Copy class="h-4 w-4" aria-hidden /> {{ t('org.event.dup.button') }}</UiAppButton>
        </div>
        <div :class="row">
          <div class="min-w-0 max-w-md"><p class="font-semibold text-bad">{{ t('org.event.cancel.title') }}</p><p class="text-sm text-mute">{{ actions.cancelBlock(ev) || t('org.event.cancel.text') }}</p></div>
          <UiAppButton variant="outline" class="w-full !text-bad sm:w-auto" :disabled="busy || !!actions.cancelBlock(ev)" @click="actions.askCancel(ev)"><XCircle class="h-4 w-4" aria-hidden /> {{ t('org.event.cancel.button') }}</UiAppButton>
        </div>
        <div :class="row">
          <div class="min-w-0 max-w-md"><p class="font-semibold text-bad">{{ t('orgEvents.manage.delete.title') }}</p><p class="text-sm text-mute">{{ actions.deleteBlock(ev) || t('orgEvents.manage.delete.text') }}</p></div>
          <UiAppButton variant="outline" class="w-full !text-bad sm:w-auto" :disabled="busy || !!actions.deleteBlock(ev)" @click="remove"><Trash2 class="h-4 w-4" aria-hidden /> {{ t('orgEvents.actions.delete') }}</UiAppButton>
        </div>
      </div>
    </section>

    <OrgEventCancelDialog />
  </div>
</template>
