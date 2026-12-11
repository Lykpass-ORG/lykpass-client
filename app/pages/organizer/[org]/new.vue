<script setup lang="ts">
import { Check, Copy, ExternalLink, Info, PartyPopper, Rocket, Save, Trash2, Wand2, X } from 'lucide-vue-next'
import type { LykEvent, PublishBlocker } from '~/types'
import type { ApiEventUpdate } from '~/utils/api'
import type { DraftTier } from '~/composables/useCopilot'

definePageMeta({ layout: false })
const { t } = useI18n()
const orgPath = useOrgPath()
const localePath = useLocalePath()
useHead({ title: () => t('builder.pageTitle') })
const auth = useAuth()
const store = useMyEvents()
const orgId = useCurrentOrganizerId()
const toast = useToast()
const { confirm } = useConfirm()
const boris = useBorisOpen()
const steps = computed(() => [t('builder.steps.describe'), t('builder.steps.details'), t('builder.steps.tickets'), t('builder.steps.review')])
const step = ref(0)
const touched = ref(false)
const thinking = ref(false)
const dir = ref<'fwd' | 'back'>('fwd')
const go = (n: number) => { dir.value = n < step.value ? 'back' : 'fwd'; step.value = n; nextTick(() => document.getElementById('wiz')?.scrollTo({ top: 0 })) }

const brief = ref('')
const f = reactive(blankEventForm({ ageGuidance: t('builder.defaults.ageAll'), refund: t('builder.defaults.refund') }))
const tiers = ref<DraftTier[]>([])
const aiDrafted = ref(false)
const reviewed = ref(false)
const venueCap = ref<number | null>(null)
const online = computed(() => f.format !== 'in-person')

const generate = () => {
  if (brief.value.trim().length < 12) { touched.value = true; return }
  thinking.value = true
  setTimeout(() => {
    const r = draftFromBrief(brief.value)
    Object.assign(f, { title: r.title, summary: r.summary, description: r.description, category: r.category, tags: cleanTags(r.tags), ageGuidance: r.ageGuidance, format: r.format, city: r.city || f.city })
    aiDrafted.value = true
    thinking.value = false
    touched.value = false
    go(1)
  }, 1000)
}

/** Prices are typed in the currency of the organizer's country. */
const { countries, load: loadCountries } = useCountries()
const currency = computed(() => {
  const code = auth.activeWorkspace.value?.country ?? auth.state.value.organizer?.country
  return countries.value?.find((c) => c.code === code)?.currency ?? 'NGN'
})

/* ---- what is in the way ---- */
const times = computed(() => formTimes(f))
const people = computed(() => tiers.value.reduce((s, x) => s + x.capacity * x.groupSize, 0))
/** What stops the details from being saved at all (a draft needs a title and a date). */
const draftErrs = computed(() => formProblems(f))
/** What stops them from going public. */
const errs = computed(() => formProblems(f, { strict: true, mustBeFuture: true }))
const tierErrs = computed(() => {
  const e = tiersProblems(tiers.value, f.timezone)
  if (!tiers.value.some((x) => !x.hidden)) e.unshift(t(tiers.value.length ? 'orgEvents.form.err.allHidden' : 'builder.errors.noTiers'))
  if (tiers.value.length > EVENT_LIMITS.tiers) e.push(t('orgEvents.form.err.tooManyTiers', { max: EVENT_LIMITS.tiers }))
  if (venueCap.value && people.value > venueCap.value) e.push(t('builder.errors.overCap', { people: people.value, cap: venueCap.value }))
  return e
})
/** What the API said was missing the last time publishing was refused; cleared as soon as anything changes. */
const refused = ref<PublishBlocker[]>([])
const blockers = computed(() => [...new Set([...formBlockers(f, tiers.value), ...refused.value])])
const checklist = computed(() => {
  const miss = new Set(blockers.value)
  return [
    { ok: f.title.trim().length >= EVENT_LIMITS.titleMin, label: t('builder.fields.title') },
    { ok: !miss.has('starts_at'), label: t('builder.checklist.futureDate'), hint: t('orgEvents.ready.hint.starts_at') },
    ...(f.format !== 'online' ? [{ ok: !miss.has('venue') && !miss.has('city'), label: t('builder.checklist.venueCity'), hint: t('orgEvents.ready.hint.venue') }] : []),
    { ok: !miss.has('tiers') && !tierErrs.value.length, label: t('builder.checklist.tiers'), hint: t('orgEvents.ready.hint.tiers') },
    ...(aiDrafted.value ? [{ ok: reviewed.value, label: t('builder.checklist.aiReviewed') }] : []),
  ]
})
const canPublish = computed(() => !errs.value.length && !tierErrs.value.length && (!aiDrafted.value || reviewed.value))
const next = () => {
  touched.value = true
  if (step.value === 1 && errs.value.length) return
  if (step.value === 2 && tierErrs.value.length) return
  touched.value = false
  go(step.value + 1)
}

/* ---- the draft on the API: created once, then changed ---- */
const eventId = ref<string | null>(null)
const saving = ref(false)
const publishing = ref(false)
const working = computed(() => saving.value || publishing.value)
const serverAt = ref<number | null>(null)
/** The API's own words for a field it refused, by field name (`slug`, `title`, …). */
const fieldErrs = ref<Record<string, string>>({})
// What the API last accepted, so the next save sends only what changed.
let lastBody: ApiEventUpdate | null = null
const adopt = (e: LykEvent) => {
  eventId.value = e.id
  f.slug = e.slug
  lastBody = eventBody(f)
  serverAt.value = Date.now()
  if (e.hasUploadedCover) setPreview(e.image, false)
}
const tiersValid = computed(() => !tiersProblems(tiers.value, f.timezone).length && tiers.value.length <= EVENT_LIMITS.tiers)

/** Where a refused field is edited, so the wizard can take the organizer there. */
const stepOf = (field: string) => (field.startsWith('tiers') ? 2 : 1)
const showRefusal = (err: unknown) => {
  const missing = missingFrom(err)
  if (isApiError(err)) {
    const fields = { ...err.fields }
    if (err.code === 'EVENT_SLUG_TAKEN') fields.slug = err.message
    // "tiers.0.name" is shown with the tiers; everything else next to its own field.
    fieldErrs.value = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.split('.')[0]!, v]))
    const first = Object.keys(fields)[0]
    if (first && step.value !== stepOf(first)) go(stepOf(first))
    refused.value = missing
  }
  toast.push(missing.length ? t('orgEvents.actions.notReady', { list: blockerList(missing) }) : apiMessage(err), { tone: 'bad' })
}

/** Save everything typed so far as a draft on the API. Answers the saved event, or null when it couldn't be (the reason is shown; nothing typed is lost). */
const persist = async (): Promise<LykEvent | null> => {
  if (draftErrs.value.length) { touched.value = true; if (step.value !== 1) go(1); toast.push(draftErrs.value[0]!, { tone: 'warn' }); return null }
  fieldErrs.value = {}
  const body = eventBody(f)
  let ev: LykEvent
  if (!eventId.value) {
    const withTiers = tiersValid.value
    ev = (await store.create({ ...body, tiers: withTiers ? tiers.value.map((x) => tierBody(x, currency.value, f.timezone)) : [] })).event
    if (withTiers) tiers.value.forEach((x, i) => { x.id = ev.tiers[i]?.id })
    adopt(ev)
  } else {
    const diff = changedFields(lastBody ?? {}, body)
    ev = Object.keys(diff).length ? (await store.update(eventId.value, diff)).event : (store.byId(eventId.value) ?? await store.refresh(eventId.value))
    adopt(ev)
    if (tiersValid.value) ev = (await store.syncTiers(ev.id, tiers.value, currency.value, f.timezone)) ?? ev
  }
  if (pendingCover.value) ev = (await sendCover(ev.id, pendingCover.value)) ?? ev
  serverAt.value = Date.now()
  return ev
}
const saveDraft = async () => {
  if (working.value) return
  saving.value = true
  try {
    if (await persist()) { writeLocal(); toast.push(t(tiersValid.value || !tiers.value.length ? 'orgEvents.wizard.draftSaved' : 'orgEvents.wizard.draftSavedNoTiers')) }
  } catch (err) { showRefusal(err) } finally { saving.value = false }
}

/* ---- cover picture ---- */
const pendingCover = shallowRef<Blob | null>(null)
const coverPreview = ref<string | null>(null)
const uploading = ref(false)
const progress = ref(0)
const coverError = ref('')
let objectUrl: string | null = null
function setPreview(url: string | null, own: boolean) {
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = own ? url : null
  coverPreview.value = url
}
async function sendCover(id: string, file: Blob): Promise<LykEvent | null> {
  uploading.value = true
  progress.value = 0
  coverError.value = ''
  try {
    const { event } = await store.uploadCover(id, file, (p) => { progress.value = p })
    pendingCover.value = null
    setPreview(event.image, false)
    return event
  } catch (err) {
    // The picture stays chosen: it is sent again with the next save.
    coverError.value = isApiError(err) && err.code === 'MEDIA_NOT_CONFIGURED' ? t('orgEvents.cover.notConfigured') : t('orgEvents.cover.failed', { why: apiMessage(err) })
    return null
  } finally { uploading.value = false }
}
/** A picture was chosen: an upload needs a saved event, so the draft is saved first when it can be. */
const pickCover = async (file: Blob) => {
  pendingCover.value = file
  setPreview(URL.createObjectURL(file), true)
  coverError.value = ''
  if (working.value || draftErrs.value.length) return
  saving.value = true
  try { if (await persist()) writeLocal() } catch (err) { showRefusal(err) } finally { saving.value = false }
}
const removeCover = async () => {
  if (pendingCover.value) { pendingCover.value = null; setPreview(null, false); coverError.value = ''; return }
  if (!eventId.value || working.value) return
  if (!(await confirm({ icon: Trash2, tone: 'bad', title: t('orgEvents.cover.removeQ'), body: t('orgEvents.cover.removeBody'), confirmLabel: t('orgEvents.cover.remove') }))) return
  saving.value = true
  try { await store.removeCover(eventId.value); setPreview(null, false) } catch (err) { showRefusal(err) } finally { saving.value = false }
}
const coverNote = computed(() => (pendingCover.value && !uploading.value ? t(draftErrs.value.length ? 'orgEvents.cover.waitingDetails' : 'orgEvents.cover.waitingSave') : ''))
const cover = computed(() => coverPreview.value || f.image || DEFAULT_COVER)
onBeforeUnmount(() => { if (objectUrl) URL.revokeObjectURL(objectUrl) })

/* ---- publish ---- */
const done = ref<LykEvent | null>(null)
const publish = async () => {
  touched.value = true
  if (!canPublish.value || working.value) return
  if (!(await confirm({ icon: Rocket, tone: 'neutral', title: t('orgEvents.confirm.publish.title', { title: f.title.trim() }), body: t(f.visibility === 'unlisted' ? 'orgEvents.confirm.publish.bodyUnlisted' : 'orgEvents.confirm.publish.body'), confirmLabel: t('builder.footer.publish') }))) return
  publishing.value = true
  try {
    const saved = await persist()
    if (!saved) return
    done.value = (await store.publish(saved.id)).event
    clearTimeout(saveT)
    try { localStorage.removeItem(DRAFT_KEY) } catch { /* nothing kept */ }
  } catch (err) { showRefusal(err) } finally { publishing.value = false }
}
const publicUrl = computed(() => (done.value && import.meta.client ? `${window.location.origin}${localePath(`/events/${done.value.slug}`)}` : ''))
const copied = ref(false)
const copyLink = async () => {
  try { await navigator.clipboard.writeText(publicUrl.value); copied.value = true; setTimeout(() => { copied.value = false }, 2500) }
  catch { toast.push(t('orgEvents.actions.copyFailed'), { tone: 'bad' }) }
}

/* ---- kept on this device as it is typed, so leaving or refreshing never loses anything ---- */
const DRAFT_KEY = 'org:draft'
const localAt = ref<number | null>(null)
const resume = ref<{ title: string; at: number } | null>(null)
const dirty = computed(() => !!(brief.value || f.title || f.description || tiers.value.length))
let saveT: ReturnType<typeof setTimeout> | undefined
function writeLocal() {
  if (!dirty.value || done.value) return
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ brief: brief.value, f: { ...f }, aiDrafted: aiDrafted.value, tiers: tiers.value, step: step.value, venueCap: venueCap.value, eventId: eventId.value, orgId: orgId.value, at: Date.now() }))
    localAt.value = Date.now()
  } catch { /* private mode: nothing is kept on the device */ }
}
watch([() => ({ ...f }), tiers], () => { refused.value = [] }, { deep: true })
watch([brief, () => ({ ...f }), tiers, step, venueCap, aiDrafted], () => {
  if (!dirty.value || done.value) return
  clearTimeout(saveT)
  saveT = setTimeout(writeLocal, 700)
}, { deep: true })
watch(() => f.slug, () => { if (fieldErrs.value.slug) fieldErrs.value = { ...fieldErrs.value, slug: '' } })
const readLocal = (): Record<string, unknown> | null => { try { const v = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null'); return v && typeof v === 'object' ? v : null } catch { return null } }
onMounted(() => {
  void loadCountries()
  const v = readLocal()
  const form = (v?.f ?? v?.d) as { title?: string } | undefined
  if (v && typeof v.at === 'number' && (!v.orgId || v.orgId === orgId.value) && (form?.title || v.brief || (Array.isArray(v.tiers) && v.tiers.length)))
    resume.value = { title: form?.title || String(v.brief ?? '').slice(0, 40) || t('builder.resume.untitled'), at: v.at }
})
const resumeDraft = async () => {
  const v = readLocal()
  resume.value = null
  if (!v) return
  brief.value = typeof v.brief === 'string' ? v.brief : ''
  Object.assign(f, reviveEventForm(v.f ?? v.d))
  aiDrafted.value = !!v.aiDrafted
  tiers.value = Array.isArray(v.tiers) ? v.tiers.map(reviveTier) : []
  venueCap.value = typeof v.venueCap === 'number' ? v.venueCap : null
  go(Math.max(0, Math.min(Number(v.step) || 0, 3)))
  // If it was already saved as a draft on the API, carry on with that one; if it is gone, this starts a new one.
  const forget = () => tiers.value.forEach((x) => { delete x.id })
  if (typeof v.eventId !== 'string') { forget(); return }
  await store.load()
  const saved = store.byId(v.eventId)
  if (!saved || saved.status !== 'draft') { forget(); return }
  eventId.value = saved.id
  lastBody = eventBody(formFromEvent(saved))
  serverAt.value = Date.now()
  if (saved.hasUploadedCover) setPreview(saved.image, false)
  const ids = new Set(saved.tiers.map((x) => x.id))
  tiers.value.forEach((x) => { if (x.id && !ids.has(x.id)) delete x.id })
}
const discardDraft = () => { try { localStorage.removeItem(DRAFT_KEY) } catch { /* nothing kept */ } resume.value = null }
const ago = (at: number) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? t('builder.ago.justNow') : m < 60 ? t('builder.ago.minutes', { n: m }) : t('builder.ago.hours', { n: Math.round(m / 60) }) }
const saveStatus = computed(() => (saving.value ? t('orgEvents.wizard.saving') : publishing.value ? t('builder.footer.publishing') : serverAt.value ? t('orgEvents.wizard.savedDraft') : localAt.value ? t('builder.savedOnDevice') : t('builder.notSaved')))

const exit = () => {
  clearTimeout(saveT)
  writeLocal()
  if (dirty.value && !done.value) toast.push(t(eventId.value ? 'orgEvents.wizard.exitDraft' : 'builder.toastSaved'))
  navigateTo(orgPath(eventId.value && !done.value ? '/organizer/events' : '/organizer'))
}
const another = () => { reloadNuxtApp({ path: orgPath('/organizer/new') }) }
const fromPrice = computed(() => { const open = tiers.value.filter((x) => !x.hidden); return open.length ? Math.min(...open.map((x) => x.price)) : null })
const whenLine = computed(() => (times.value.start && times.value.end && times.value.end > times.value.start ? fmtEventWhen({ startsAt: times.value.start.toISOString(), endsAt: times.value.end.toISOString(), timezone: f.timezone }, { weekday: 'short', day: 'numeric', month: 'short' }) : ''))
const whereLine = computed(() => (f.format === 'online' ? formatLabel('online') : [f.venue.trim(), f.city.trim()].filter(Boolean).join(', ')))
</script>

<template>
  <div class="flex h-dvh flex-col bg-paper text-ink">
    <a href="#wiz" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-ctl focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ t('builder.skipToForm') }}</a>
    <header class="flex min-h-14 shrink-0 items-center gap-2 border-b border-sep px-3 sm:gap-3 sm:px-6 md:h-[4.75rem]">
      <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink/80 hover:bg-tint" :aria-label="t('builder.exit')" :title="t('builder.exit')" @click="exit"><X class="h-5 w-5" aria-hidden /></button>
      <div class="min-w-0 flex-1 md:w-56 md:flex-none"><p class="truncate text-sm font-semibold">{{ f.title || t('builder.newEvent') }}</p><p class="truncate text-xs text-mute" aria-live="polite">{{ saveStatus }}</p></div>
      <div v-if="!done" class="mx-auto hidden w-full max-w-xl px-4 md:block"><OrgWizardStepper :steps="steps" :current="step" /></div>
      <div class="ml-auto flex shrink-0 items-center gap-1">
        <button v-if="step > 0 && !done" type="button" class="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-ctl px-2.5 text-sm font-semibold hover:bg-tint disabled:opacity-50 lg:px-4" :disabled="working" :aria-label="t('orgEvents.wizard.saveDraft')" :title="t('orgEvents.wizard.saveDraft')" @click="saveDraft"><Save class="h-4 w-4 shrink-0" aria-hidden /><span class="hidden lg:inline">{{ saving ? t('orgEvents.wizard.saving') : t('orgEvents.wizard.saveDraft') }}</span></button>
        <button type="button" class="grid h-10 w-10 place-items-center rounded-full hover:bg-tint" :aria-label="t('builder.askBoris')" aria-haspopup="dialog" @click="boris = true"><BrandBoris :size="26" /></button><ThemeToggle class="!h-10 !w-10" />
      </div>
    </header>
    <div v-if="!done" class="shrink-0 px-4 pb-1 pt-3 md:hidden"><OrgWizardStepper :steps="steps" :current="step" /></div>

    <div id="wiz" class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain" tabindex="-1">
      <section v-if="done" class="mx-auto max-w-xl px-4 py-12 text-center sm:py-20" aria-labelledby="done-h">
        <span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ok-tint text-ok"><PartyPopper class="h-7 w-7" aria-hidden /></span>
        <h1 id="done-h" class="mt-5 font-display text-3xl font-semibold [overflow-wrap:anywhere]">{{ t('orgEvents.wizard.done.title', { title: done.title }) }}</h1>
        <p class="mt-2 text-mute" role="status">{{ t(done.visibility === 'unlisted' ? 'orgEvents.wizard.done.bodyUnlisted' : 'orgEvents.wizard.done.body') }}</p>
        <div class="mt-6 flex min-w-0 flex-col items-stretch gap-2 rounded-card bg-grp p-3 text-left sm:flex-row sm:items-center">
          <p class="min-w-0 flex-1 truncate px-2 text-sm font-medium" :title="publicUrl">{{ publicUrl }}</p>
          <UiAppButton variant="night" @click="copyLink"><component :is="copied ? Check : Copy" class="h-4 w-4" aria-hidden />{{ copied ? t('orgEvents.wizard.done.copied') : t('orgEvents.wizard.done.copy') }}</UiAppButton>
        </div>
        <p class="sr-only" aria-live="polite">{{ copied ? t('orgEvents.actions.linkCopied') : '' }}</p>
        <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <UiAppButton size="lg" :to="localePath(`/events/${done.slug}`)"><ExternalLink class="h-4 w-4" aria-hidden />{{ t('orgEvents.wizard.done.view') }}</UiAppButton>
          <UiAppButton size="lg" variant="soft" :to="orgPath(`/organizer/events/${done.slug}`)">{{ t('org.nav.manageEvent') }}</UiAppButton>
        </div>
        <button type="button" class="mt-6 text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="another">{{ t('orgEvents.wizard.done.another') }}</button>
      </section>

      <div v-else class="mx-auto grid max-w-[88rem] gap-12 px-4 pb-24 pt-8 sm:px-8 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div class="mx-auto w-full min-w-0 max-w-3xl xl:mx-0 xl:max-w-none">
          <div v-if="resume" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-grp p-4" role="status"><p class="min-w-0 text-sm [overflow-wrap:anywhere]"><span class="font-semibold">{{ t('builder.resume.saved') }}</span> {{ resume.title }} <span class="text-mute">· {{ ago(resume.at) }}</span></p><div class="flex flex-wrap gap-2"><UiAppButton @click="resumeDraft">{{ t('builder.resume.resume') }}</UiAppButton><UiAppButton variant="soft" @click="discardDraft">{{ t('builder.resume.discard') }}</UiAppButton></div></div>

          <Transition :name="dir" mode="out-in">
            <section v-if="step === 0" key="s0" class="mt-8 rounded-panel bg-tint p-5 sm:p-8" aria-labelledby="s0">
              <h2 id="s0" class="flex items-center gap-3 font-display text-2xl font-semibold"><BrandBoris :size="40" :thinking="thinking" /> {{ t('builder.describe.title') }}</h2>
              <p class="mt-2 text-mute">{{ t('builder.describe.intro') }}</p>
              <label for="brief" class="sr-only">{{ t('builder.describe.label') }}</label>
              <textarea id="brief" v-model="brief" rows="4" class="mt-4 w-full rounded-panel border border-line bg-surface p-4 field-draw focus:outline-none" :placeholder="t('builder.describe.placeholder')" />
              <p v-if="touched && brief.trim().length < 12" class="mt-1 text-sm text-bad" role="alert">{{ t('builder.describe.tooShort') }}</p>
              <div class="mt-4 flex flex-wrap items-center gap-3">
                <UiAppButton size="lg" :disabled="thinking" @click="generate"><Wand2 class="h-4 w-4" aria-hidden /> {{ thinking ? t('builder.describe.drafting') : t('builder.describe.draft') }}</UiAppButton>
                <button type="button" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="go(1)">{{ t('builder.describe.skip') }}</button>
              </div>
            </section>

            <section v-else-if="step === 1" key="s1" class="mt-8 space-y-8" aria-labelledby="s1">
              <h2 id="s1" class="font-display text-2xl font-semibold">{{ t('builder.details.title') }}</h2>
              <UiCollapse v-if="aiDrafted" id="wizard-ai-note" :title="t('builder.details.aiTitle')" ai :hint="t('builder.details.aiHint')"><p class="text-sm text-mute">{{ t('builder.details.aiBody') }}</p></UiCollapse>
              <OrgEventDetailsFields :model-value="f" :errors="fieldErrs" />
              <OrgEventWhenFields :model-value="f" :errors="fieldErrs" future />
              <div v-if="f.format !== 'online'" class="max-w-xs"><label for="vc" class="text-sm font-medium">{{ t('builder.fields.venueCap') }} <span class="font-normal text-mute">{{ t('builder.fields.venueCapHint') }}</span></label><input id="vc" :value="venueCap ?? ''" type="number" inputmode="numeric" min="1" :class="fieldCls" :placeholder="t('builder.fields.venueCapPlaceholder')" @input="venueCap = Number(($event.target as HTMLInputElement).value) || null"><p class="mt-1 text-xs text-mute">{{ t('builder.fields.venueCapNote') }}</p></div>
              <OrgEventStreamFields v-if="online" :model-value="f" :errors="fieldErrs" />
              <OrgEventCoverPicker v-model:image="f.image" :uploaded="coverPreview" :uploading="uploading" :progress="progress" :error="coverError" :note="coverNote" :disabled="working && !uploading" @pick="pickCover" @remove-upload="removeCover" />
              <OrgEventLinkFields :model-value="f" :slug-error="fieldErrs.slug" />
              <div>
                <h3 class="text-sm font-semibold">{{ t('orgEvents.extras.title') }}</h3>
                <p class="mb-3 mt-0.5 text-sm text-mute">{{ t('orgEvents.extras.intro') }}</p>
                <OrgEventExtras :model-value="f" />
              </div>
              <ul v-if="touched && errs.length" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in errs" :key="e">{{ e }}</li></ul>
            </section>

            <section v-else-if="step === 2" key="s2" class="mt-8" aria-labelledby="s2">
              <h2 id="s2" class="font-display text-2xl font-semibold">{{ t('builder.tickets.title') }}</h2>
              <p class="mb-5 mt-1 text-mute">{{ t('builder.tickets.intro') }}</p>
              <TierBuilder v-model="tiers" :category="f.category" :currency="currency" :zone="f.timezone" :touched="touched" :limit="venueCap ?? undefined" />
              <p v-if="fieldErrs.tiers" class="mt-4 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ fieldErrs.tiers }}</p>
              <ul v-if="touched && tierErrs.length" class="mt-4 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in tierErrs" :key="e">{{ e }}</li></ul>
            </section>

            <section v-else key="s3" class="mt-8 space-y-6" aria-labelledby="s3">
              <h2 id="s3" class="font-display text-2xl font-semibold">{{ t('builder.review.title') }}</h2>
              <div class="overflow-hidden rounded-panel ring-1 ring-line">
                <img :src="cover" alt="" class="aspect-video w-full object-cover sm:aspect-[21/8]">
                <div class="min-w-0 p-5 sm:p-6">
                  <p class="text-sm font-medium text-brand-ink">{{ categoryLabel(f.category) }} · {{ formatLabel(f.format) }} · {{ t(`orgEvents.form.visibility.${f.visibility}`) }}</p>
                  <h3 class="mt-1 font-display text-2xl font-semibold [overflow-wrap:anywhere]">{{ f.title }}</h3>
                  <p class="mt-1 text-mute">{{ [whenLine, whereLine].filter(Boolean).join(' · ') }}</p>
                  <p v-if="f.description.trim()" class="mt-3 line-clamp-[12] whitespace-pre-line text-sm text-ink-2 [overflow-wrap:anywhere]">{{ f.description }}</p>
                </div>
              </div>
              <div class="rounded-panel bg-tint p-5">
                <h3 class="font-display text-lg font-semibold">{{ t('builder.review.ticketsTotal', people) }}</h3>
                <ul class="mt-2 divide-y divide-line text-sm">
                  <li v-for="x in tiers" :key="x.uid" class="flex items-center justify-between gap-3 py-2"><span class="min-w-0 [overflow-wrap:anywhere]"><span class="font-semibold">{{ x.name }}</span> <span class="text-mute">{{ t('builder.review.tierMeta', { size: x.groupSize, cap: x.capacity }) }}<template v-if="x.hidden"> · {{ t('orgEvents.tier.hiddenBadge') }}</template></span></span><span class="tabular shrink-0">{{ naira(x.price, currency) }}</span></li>
                </ul>
              </div>
              <div class="rounded-card bg-surface p-5 ring-1 ring-sep xl:hidden"><OrgEventReadiness :items="checklist" /></div>
              <div class="flex items-start gap-3 rounded-card bg-warn-tint p-4 text-sm text-warn"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('builder.review.publishNote') }}</div>
              <label v-if="aiDrafted" class="flex items-start gap-3 text-sm"><input v-model="reviewed" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"> {{ t('builder.review.reviewedCheck') }}</label>
              <ul v-if="errs.length || tierErrs.length" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in [...errs, ...tierErrs]" :key="e">{{ e }}</li></ul>
            </section>
          </Transition>
        </div>

        <aside class="hidden xl:block" :aria-label="t('builder.preview.label')">
          <div class="sticky top-2 space-y-4">
            <p class="px-1 text-xs font-semibold text-mute">{{ t('builder.preview.label') }}</p>
            <div class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
              <div class="relative aspect-video overflow-hidden bg-tint"><img :src="cover" alt="" class="h-full w-full object-cover"><span v-if="f.format !== 'in-person'" class="absolute left-3 top-3 rounded-tag bg-night/85 px-2.5 py-1 text-xs font-semibold text-white">{{ formatLabel(f.format) }}</span></div>
              <div class="min-w-0 p-5">
                <p class="text-[0.82rem] font-medium text-brand-ink">{{ whenLine || t('builder.preview.pickDate') }}</p>
                <h3 class="mt-1.5 font-display text-xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ f.title || t('builder.preview.titlePlaceholder') }}</h3>
                <p class="mt-1 text-sm text-mute">{{ whereLine || t('builder.fields.venue') }}</p>
                <ul v-if="tiers.length" class="mt-3 flex flex-wrap gap-1.5"><li v-for="x in tiers.filter((y) => !y.hidden)" :key="x.uid" class="rounded-tag bg-surface px-2.5 py-1 text-xs font-medium ring-1 ring-line">{{ x.name || t('builder.preview.tier') }}<span v-if="x.groupSize > 1" class="text-mute"> · {{ x.groupSize }}</span></li></ul>
                <p class="mt-4 font-display text-lg font-semibold"><span class="text-xs font-medium text-mute">{{ t('builder.preview.from') }} </span>{{ fromPrice === null ? '—' : naira(fromPrice, currency) }}</p>
              </div>
            </div>
            <div class="rounded-card bg-surface p-5 ring-1 ring-sep"><OrgEventReadiness :items="checklist" /></div>
          </div>
        </aside>
      </div>
    </div>

    <footer v-if="step > 0 && !done" class="shrink-0 border-t border-sep bg-paper/90 px-4 py-3 backdrop-blur-xl sm:px-8">
      <div class="mx-auto flex max-w-[88rem] items-center justify-between gap-3">
        <UiAppButton variant="soft" :disabled="working" @click="go(step - 1)">{{ t('common.back') }}</UiAppButton>
        <p class="hidden min-w-0 truncate text-sm text-mute sm:block">{{ t('builder.footer.stepOf', { n: step + 1, total: steps.length, name: steps[step] }) }}</p>
        <UiAppButton v-if="step < 3" size="lg" @click="next">{{ t('common.continue') }}</UiAppButton>
        <UiAppButton v-else size="lg" :disabled="!canPublish || working" @click="publish">{{ publishing ? t('builder.footer.publishing') : t('builder.footer.publish') }}</UiAppButton>
      </div>
    </footer>
    <OrgBorisSheet :lift="step > 0 && !done" />
    <OrgToaster />
    <UiConfirmHost />
  </div>
</template>
