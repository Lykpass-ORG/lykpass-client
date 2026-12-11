<script setup lang="ts">
import { ArrowRight, Check, Copy, ExternalLink, Info, PartyPopper, Rocket, Save, Trash2, Wallet, Wand2, X } from 'lucide-vue-next'
import type { LykEvent, PublishBlocker } from '~/types'
import type { ApiEventUpdate } from '~/utils/api'
import type { DraftTier } from '~/composables/useCopilot'
import type { FormPart } from '~/utils/eventForm'

/*
 * Create an event, one small question at a time: Basics → Where → When → Look and story → Tickets →
 * Extras → Review and publish. Each step checks only itself on Continue and shows what is wrong next to
 * the field. Everything typed is kept on this device as it is typed, and "Save draft" keeps it on the
 * account. Nothing about payouts or identity checks stands in the way of creating or publishing.
 */
definePageMeta({ layout: false })
const { t, locale } = useI18n()
const orgPath = useOrgPath()
const localePath = useLocalePath()
useHead({ title: () => t('builder.pageTitle') })
const auth = useAuth()
const store = useMyEvents()
const orgId = useCurrentOrganizerId()
const toast = useToast()
const { confirm } = useConfirm()
const boris = useBorisOpen()
const { role } = useOrgRole()

const STEPS = ['basics', 'where', 'when', 'story', 'tickets', 'extras', 'publish'] as const satisfies readonly FormPart[]
const LAST = STEPS.length - 1
const steps = computed(() => STEPS.map((k) => t(`builder.steps.${k}`)))
const step = ref(0)
/** The furthest step reached, so the stepper can offer the way back (and forward again). */
const reached = ref(0)
const part = computed(() => STEPS[step.value]!)
/** Steps someone tried to leave: their problems are shown from then on. */
const tried = ref<Partial<Record<FormPart, boolean>>>({})
const dir = ref<'fwd' | 'back'>('fwd')
// While one step slides out and the next slides in, there is nothing to point at yet.
let moving = false
let wantProblem = false
const go = (n: number) => {
  const to = Math.max(0, Math.min(LAST, n))
  if (to === step.value) return
  moving = true
  dir.value = to < step.value ? 'back' : 'fwd'
  step.value = to
  reached.value = Math.max(reached.value, to)
  nextTick(() => document.getElementById('wiz')?.scrollTo({ top: 0 }))
}
const goPart = (p: FormPart) => go(STEPS.indexOf(p))
// The new step's heading takes focus, so a screen reader says where it is and Tab starts at its first field.
const stepShown = () => {
  moving = false
  if (wantProblem) { wantProblem = false; showProblem() } else document.getElementById('step-h')?.focus({ preventScroll: true })
}
/** Bring the first thing that is wrong on this step into view, and put the cursor in it when it is a field. */
function showProblem() {
  const wiz = document.getElementById('wiz')
  const el = wiz?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? wiz?.querySelector<HTMLElement>('[role="alert"]')
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  if (el.matches('input, textarea, button')) el.focus({ preventScroll: true })
}
const focusProblem = () => {
  if (!moving) { nextTick(showProblem); return }
  wantProblem = true
  // Should the step never finish arriving, still point at the problem.
  setTimeout(() => { if (wantProblem) { wantProblem = false; moving = false; showProblem() } }, 900)
}

const f = reactive(blankEventForm({ ageGuidance: t('builder.defaults.ageAll'), refund: t('builder.defaults.refund') }))
const tiers = ref<DraftTier[]>([])
/** "Free or paid?", once answered. */
const ticketMode = ref<'free' | 'paid' | null>(null)
const venueCap = ref<number | null>(null)
const online = computed(() => f.format !== 'in-person')

/* ---- "describe it and Boris drafts it": an optional shortcut on the first step ---- */
const brief = ref('')
const briefTried = ref(false)
const thinking = ref(false)
const aiDrafted = ref(false)
const reviewed = ref(false)
const generate = () => {
  if (brief.value.trim().length < 12) { briefTried.value = true; return }
  thinking.value = true
  setTimeout(() => {
    const r = draftFromBrief(brief.value)
    Object.assign(f, { title: r.title, summary: r.summary, description: r.description, category: r.category, tags: cleanTags(r.tags), ageGuidance: r.ageGuidance, format: r.format, city: r.city || f.city })
    aiDrafted.value = true
    thinking.value = false
    briefTried.value = false
    toast.push(t('builder.describe.drafted'))
  }, 1000)
}

/* ---- country: any country we are open in; it decides the currency and, where it can, the time zone ---- */
const { countries, load: loadCountries } = useCountries()
const countryInfo = computed(() => countries.value?.find((c) => c.code === f.country) ?? null)
/** What the API said the event's currency is, the last time it was saved. */
const savedCurrency = ref('')
/** The currency prices are typed in: the event's country's, whatever the organizer's own country or payout setup. */
const currency = computed(() => countryInfo.value?.currency ?? savedCurrency.value)
/** The same for showing amounts: naira only for the moment before the list of countries has loaded. */
const cur = computed(() => currency.value || 'NGN')
const countryName = computed(() => {
  if (!f.country) return ''
  try { return new Intl.DisplayNames([locale.value], { type: 'region' }).of(f.country) ?? f.country } catch { return f.country }
})
/** Start from the organizer's own country when it is one we are open in; anything else is theirs to pick. */
async function ensureCountry() {
  await loadCountries()
  if (f.country) return
  const home = auth.activeWorkspace.value?.country ?? auth.state.value.organizer?.country ?? ''
  if (home && countries.value?.some((c) => c.code === home)) f.country = home
}
/** The time zone the form last set by itself. While it is still the one in the form, the country may set it again. */
const autoZone = ref(f.timezone)
const zoneFromCountry = computed(() => !!f.country && f.timezone === autoZone.value && zoneOfCountry(f.country) === f.timezone)
/** Prices were typed, then the country changed to one with another currency: the numbers stay, and we say so. */
const currencyChange = ref<{ from: string; to: string } | null>(null)
watch(() => f.country, (code) => {
  const zone = zoneOfCountry(code)
  if (zone && isTimeZone(zone) && f.timezone === autoZone.value) { f.timezone = zone; autoZone.value = zone }
})
watch(currency, (now, was) => {
  if (!now || !was || now === was) return
  const from = currencyChange.value?.from ?? was
  currencyChange.value = from !== now && tiers.value.some((x) => x.price > 0) ? { from, to: now } : null
})

/* ---- what is in the way ---- */
const times = computed(() => formTimes(f))
const people = computed(() => tiers.value.reduce((s, x) => s + x.capacity * x.groupSize, 0))
/** What stops the details from being saved at all (a draft needs a title and a date), by field. */
const draftProblems = computed(() => fieldProblems(f))
/** What stops them from going public, by field. */
const problems = computed(() => fieldProblems(f, { strict: true, mustBeFuture: true }))
const tierErrs = computed(() => {
  const e = tiersProblems(tiers.value, f.timezone)
  if (!tiers.value.some((x) => !x.hidden)) e.unshift(t(tiers.value.length ? 'orgEvents.form.err.allHidden' : ticketMode.value ? 'builder.errors.noTiers' : 'builder.errors.chooseKind'))
  if (ticketMode.value === 'paid' && tiers.value.length && tiers.value.every((x) => x.price === 0)) e.push(t('builder.errors.paidNoPrice'))
  if (tiers.value.length > EVENT_LIMITS.tiers) e.push(t('orgEvents.form.err.tooManyTiers', { max: EVENT_LIMITS.tiers }))
  if (venueCap.value && people.value > venueCap.value) e.push(t('builder.errors.overCap', { people: people.value, cap: venueCap.value }))
  return e
})
/** The API's own words for a field it refused, by field name (`slug`, `title`, …). */
const fieldErrs = ref<Record<string, string>>({})
/** What is shown next to the fields: the API's answers, and our own checks for the steps already tried. */
const errors = computed(() => {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(problems.value)) if (tried.value[partOfField(k)]) out[k] = v
  for (const [k, v] of Object.entries(fieldErrs.value)) if (v) out[k] = v
  return out
})
/** Every step that still has something to fix, for the review step. */
const toFix = computed(() => {
  const out: { part: FormPart; text: string }[] = []
  for (const [k, v] of Object.entries(problems.value)) out.push({ part: partOfField(k), text: v })
  for (const text of tierErrs.value) out.push({ part: 'tickets', text })
  return out
})
/** What the API said was missing the last time publishing was refused; cleared as soon as anything changes. */
const refused = ref<PublishBlocker[]>([])
const blockers = computed(() => [...new Set([...formBlockers(f, tiers.value), ...refused.value])])
const checklist = computed(() => {
  const miss = new Set(blockers.value)
  return [
    { ok: f.title.trim().length >= EVENT_LIMITS.titleMin, label: t('builder.fields.title') },
    ...(f.format !== 'online' ? [{ ok: !miss.has('venue') && !miss.has('city'), label: t('builder.checklist.venueCity'), hint: t('orgEvents.ready.hint.venue') }] : []),
    { ok: !miss.has('starts_at'), label: t('builder.checklist.futureDate'), hint: t('orgEvents.ready.hint.starts_at') },
    { ok: !miss.has('tiers') && !tierErrs.value.length, label: t('builder.checklist.tiers'), hint: t('orgEvents.ready.hint.tiers') },
    ...(aiDrafted.value ? [{ ok: reviewed.value, label: t('builder.checklist.aiReviewed') }] : []),
  ]
})
const canPublish = computed(() => !toFix.value.length && (!aiDrafted.value || reviewed.value))
/** Continue: only this step is checked. */
const next = () => {
  tried.value[part.value] = true
  const bad = part.value === 'tickets' ? tierErrs.value.length > 0 : Object.keys(partProblems(problems.value, part.value)).length > 0
  if (bad) { focusProblem(); return }
  go(step.value + 1)
}
const extrasEmpty = computed(() => !f.lineup.length && !f.agenda.length && !f.faqs.length)

/* ---- the draft on the API: created once, then changed ---- */
const eventId = ref<string | null>(null)
const saving = ref(false)
const publishing = ref(false)
const working = computed(() => saving.value || publishing.value)
const serverAt = ref<number | null>(null)
// What the API last accepted, so the next save sends only what changed.
let lastBody: ApiEventUpdate | null = null
const adopt = (e: LykEvent) => {
  eventId.value = e.id
  f.slug = e.slug
  savedCurrency.value = e.currency
  lastBody = eventBody(f)
  serverAt.value = Date.now()
  if (e.hasUploadedCover) setPreview(e.image, false)
}
const tiersValid = computed(() => !tiersProblems(tiers.value, f.timezone).length && tiers.value.length <= EVENT_LIMITS.tiers)

const showRefusal = (err: unknown) => {
  const missing = missingFrom(err)
  if (isApiError(err)) {
    const fields = { ...err.fields }
    if (err.code === 'EVENT_SLUG_TAKEN') fields.slug = err.message
    if (err.code === 'COUNTRY_NOT_FOUND') fields.country = err.message
    // "tiers.0.name" is shown with the tiers; everything else next to its own field.
    fieldErrs.value = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.split('.')[0]!, v]))
    // Take the organizer to where the refused field is edited.
    const first = Object.keys(fields)[0]
    if (first) { goPart(partOfField(first)); focusProblem() }
    refused.value = missing
  }
  toast.push(missing.length ? t('orgEvents.actions.notReady', { list: blockerList(missing) }) : apiMessage(err), { tone: 'bad' })
}

/** Save everything typed so far as a draft on the API. Answers the saved event, or null when it couldn't be (the reason is shown; nothing typed is lost). */
const persist = async (): Promise<LykEvent | null> => {
  const [field, why] = Object.entries(draftProblems.value)[0] ?? []
  if (field && why) { const p = partOfField(field); tried.value[p] = true; goPart(p); focusProblem(); toast.push(why, { tone: 'warn' }); return null }
  // Prices are sent in the minor units of the country's currency, so the country has to be known first.
  await ensureCountry()
  if (!countryInfo.value) { tried.value.where = true; goPart('where'); focusProblem(); toast.push(t('orgEvents.form.err.country'), { tone: 'warn' }); return null }
  fieldErrs.value = {}
  const body = eventBody(f)
  let ev: LykEvent
  if (!eventId.value) {
    const withTiers = tiersValid.value
    ev = (await store.create({ ...body, tiers: withTiers ? tiers.value.map((x) => tierBody(x, countryInfo.value!.currency, f.timezone)) : [] })).event
    if (withTiers) tiers.value.forEach((x, i) => { x.id = ev.tiers[i]?.id })
    adopt(ev)
  } else {
    const diff = changedFields(lastBody ?? {}, body)
    ev = Object.keys(diff).length ? (await store.update(eventId.value, diff)).event : (store.byId(eventId.value) ?? await store.refresh(eventId.value))
    adopt(ev)
    // The event's own currency, as the API now has it: after a change of country the same numbers are sent again in it.
    if (tiersValid.value) ev = (await store.syncTiers(ev.id, tiers.value, ev.currency, f.timezone)) ?? ev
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
  if (working.value || Object.keys(draftProblems.value).length || !countryInfo.value) return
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
const coverNote = computed(() => (pendingCover.value && !uploading.value ? t(Object.keys(draftProblems.value).length ? 'orgEvents.cover.waitingDetails' : 'orgEvents.cover.waitingSave') : ''))
const cover = computed(() => coverPreview.value || f.image || DEFAULT_COVER)
onBeforeUnmount(() => { if (objectUrl) URL.revokeObjectURL(objectUrl) })

/* ---- publish ---- */
const done = ref<LykEvent | null>(null)
const publish = async () => {
  tried.value = Object.fromEntries(STEPS.map((k) => [k, true]))
  if (!canPublish.value) { focusProblem(); return }
  if (working.value) return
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
/** The shape of what is kept: 2 since the wizard has seven steps (older drafts counted four). */
const DRAFT_VERSION = 2
const localAt = ref<number | null>(null)
const resume = ref<{ title: string; at: number } | null>(null)
const dirty = computed(() => !!(brief.value || f.title || f.description || tiers.value.length))
let saveT: ReturnType<typeof setTimeout> | undefined
function writeLocal() {
  if (!dirty.value || done.value) return
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ v: DRAFT_VERSION, brief: brief.value, f: { ...f }, aiDrafted: aiDrafted.value, tiers: tiers.value, ticketMode: ticketMode.value, step: step.value, reached: reached.value, venueCap: venueCap.value, autoZone: autoZone.value, eventId: eventId.value, orgId: orgId.value, at: Date.now() }))
    localAt.value = Date.now()
  } catch { /* private mode: nothing is kept on the device */ }
}
watch([() => ({ ...f }), tiers], () => { refused.value = [] }, { deep: true })
watch([brief, () => ({ ...f }), tiers, ticketMode, step, venueCap, aiDrafted], () => {
  if (!dirty.value || done.value) return
  clearTimeout(saveT)
  saveT = setTimeout(writeLocal, 700)
}, { deep: true })
// The API's answer about a field stops applying once that field is changed.
const forget = (field: string) => { if (fieldErrs.value[field]) fieldErrs.value = { ...fieldErrs.value, [field]: '' } }
watch(() => f.slug, () => forget('slug'))
watch(() => f.country, () => forget('country'))
watch(() => f.title, () => forget('title'))
const readLocal = (): Record<string, unknown> | null => { try { const v = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null'); return v && typeof v === 'object' ? v : null } catch { return null } }
onMounted(() => {
  void ensureCountry()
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
  const form = reviveEventForm(v.f ?? v.d)
  // The zone comes with the draft, so the country coming back must not set it again.
  autoZone.value = typeof v.autoZone === 'string' ? v.autoZone : ''
  Object.assign(f, form)
  aiDrafted.value = !!v.aiDrafted
  tiers.value = Array.isArray(v.tiers) ? v.tiers.map(reviveTier) : []
  ticketMode.value = v.ticketMode === 'free' || v.ticketMode === 'paid' ? v.ticketMode : null
  venueCap.value = typeof v.venueCap === 'number' ? v.venueCap : null
  currencyChange.value = null
  // A draft from when the wizard had four steps (Describe, Details, Tickets, Review) opens at the step that took its place.
  const at = Number(v.step) || 0
  const to = v.v === DRAFT_VERSION ? at : ([0, 0, 4, 6][at] ?? 0)
  reached.value = Math.max(0, Math.min(LAST, v.v === DRAFT_VERSION ? Number(v.reached) || to : to))
  go(to)
  void ensureCountry()
  // If it was already saved as a draft on the API, carry on with that one; if it is gone, this starts a new one.
  const fresh = () => tiers.value.forEach((x) => { delete x.id })
  if (typeof v.eventId !== 'string') { fresh(); return }
  await store.load()
  const saved = store.byId(v.eventId)
  if (!saved || saved.status !== 'draft') { fresh(); return }
  eventId.value = saved.id
  savedCurrency.value = saved.currency
  if (!f.country) f.country = saved.country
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
const shownTiers = computed(() => tiers.value.filter((x) => !x.hidden))
const fromPrice = computed(() => (shownTiers.value.length ? Math.min(...shownTiers.value.map((x) => x.price)) : null))
const paid = computed(() => tiers.value.some((x) => x.price > 0))
const whenLine = computed(() => (times.value.start && times.value.end && times.value.end > times.value.start ? fmtEventWhen({ startsAt: times.value.start.toISOString(), endsAt: times.value.end.toISOString(), timezone: f.timezone }, { weekday: 'short', day: 'numeric', month: 'short' }) : ''))
const whereLine = computed(() => (f.format === 'online' ? formatLabel('online') : [f.venue.trim(), f.city.trim()].filter(Boolean).join(', ')))
const tierLine = (x: DraftTier) => (x.price === 0 ? t('orgEvents.tier.summaryFree', { n: fmtNumber(x.capacity) }, x.capacity) : t('orgEvents.tier.summary', { n: fmtNumber(x.capacity), price: fmtNaira(x.price, cur.value) }, x.capacity))
</script>

<template>
  <div class="flex h-dvh flex-col bg-paper text-ink">
    <a href="#wiz" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-ctl focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ t('builder.skipToForm') }}</a>
    <header class="flex min-h-14 shrink-0 items-center gap-2 border-b border-sep px-3 sm:gap-3 sm:px-6 xl:h-[4.75rem]">
      <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink/80 hover:bg-tint" :aria-label="t('builder.exit')" :title="t('builder.exit')" @click="exit"><X class="h-5 w-5" aria-hidden /></button>
      <div class="min-w-0 flex-1 xl:w-52 xl:flex-none"><p class="truncate text-sm font-semibold">{{ f.title || t('builder.newEvent') }}</p><p class="truncate text-xs text-mute" aria-live="polite">{{ saveStatus }}</p></div>
      <div v-if="!done" class="mx-auto hidden w-full max-w-2xl px-4 xl:block"><OrgWizardStepper :steps="steps" :current="step" :reached="reached" @go="go" /></div>
      <div class="ml-auto flex shrink-0 items-center gap-1">
        <button v-if="!done" type="button" class="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-ctl px-2.5 text-sm font-semibold hover:bg-tint disabled:opacity-50 lg:px-4" :disabled="working" :aria-label="t('orgEvents.wizard.saveDraft')" :title="t('orgEvents.wizard.saveDraft')" @click="saveDraft"><Save class="h-4 w-4 shrink-0" aria-hidden /><span class="hidden lg:inline">{{ saving ? t('orgEvents.wizard.saving') : t('orgEvents.wizard.saveDraft') }}</span></button>
        <button type="button" class="grid h-10 w-10 place-items-center rounded-full hover:bg-tint" :aria-label="t('builder.askBoris')" aria-haspopup="dialog" @click="boris = true"><BrandBoris :size="26" /></button><ThemeToggle class="!h-10 !w-10" />
      </div>
    </header>
    <div v-if="!done" class="shrink-0 border-b border-sep px-4 py-2.5 sm:px-8 xl:hidden"><OrgWizardStepper compact :steps="steps" :current="step" /></div>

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
          <UiAppButton size="lg" class="max-sm:whitespace-normal" :to="localePath(`/events/${done.slug}`)"><ExternalLink class="h-4 w-4" aria-hidden />{{ t('orgEvents.wizard.done.view') }}</UiAppButton>
          <UiAppButton size="lg" variant="soft" :to="orgPath(`/organizer/events/${done.slug}`)">{{ t('org.nav.manageEvent') }}</UiAppButton>
        </div>
        <button type="button" class="mt-4 inline-flex min-h-10 items-center text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="another">{{ t('orgEvents.wizard.done.another') }}</button>
      </section>

      <div v-else class="mx-auto grid max-w-[88rem] gap-12 px-4 pb-10 pt-6 sm:px-8 sm:pt-8 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div class="mx-auto w-full min-w-0 max-w-2xl xl:mx-0 xl:max-w-3xl">
          <div v-if="resume" class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card bg-grp p-4" role="status"><p class="min-w-0 text-sm [overflow-wrap:anywhere]"><span class="font-semibold">{{ t('builder.resume.saved') }}</span> {{ resume.title }} <span class="text-mute">· {{ ago(resume.at) }}</span></p><div class="flex flex-wrap gap-2"><UiAppButton @click="resumeDraft">{{ t('builder.resume.resume') }}</UiAppButton><UiAppButton variant="soft" @click="discardDraft">{{ t('builder.resume.discard') }}</UiAppButton></div></div>

          <Transition :name="dir" mode="out-in" @after-enter="stepShown">
            <section :key="part" class="min-w-0" aria-labelledby="step-h">
              <h2 id="step-h" tabindex="-1" class="font-display text-2xl font-semibold leading-tight outline-none [overflow-wrap:anywhere] sm:text-3xl">{{ t(`builder.step.${part}.title`) }}</h2>
              <p class="mt-1.5 text-mute">{{ t(`builder.step.${part}.intro`) }}</p>

              <!-- 1. Basics -->
              <div v-if="part === 'basics'" class="mt-6 space-y-6">
                <OrgEventBasicsFields :model-value="f" :errors="errors" />
                <UiCollapse id="wizard-boris" :title="t('builder.describe.title')" ai :hint="t('builder.describe.optional')" :default-open="false">
                  <div class="flex items-start gap-3"><BrandBoris :size="36" :thinking="thinking" class="shrink-0" /><p class="min-w-0 text-sm text-mute">{{ t('builder.describe.intro') }}</p></div>
                  <label for="brief" class="sr-only">{{ t('builder.describe.label') }}</label>
                  <textarea id="brief" v-model="brief" rows="3" class="mt-3 w-full rounded-card border border-line bg-surface p-3.5 text-base field-draw focus:outline-none sm:text-[0.95rem]" :placeholder="t('builder.describe.placeholder')" :aria-invalid="briefTried && brief.trim().length < 12 ? 'true' : undefined" />
                  <p v-if="briefTried && brief.trim().length < 12" class="mt-1 text-sm text-bad" role="alert">{{ t('builder.describe.tooShort') }}</p>
                  <UiAppButton variant="night" class="mt-3" :disabled="thinking" @click="generate"><Wand2 class="h-4 w-4" aria-hidden /> {{ thinking ? t('builder.describe.drafting') : t('builder.describe.draft') }}</UiAppButton>
                  <p v-if="aiDrafted" class="mt-3 text-sm text-mute" role="status">{{ t('builder.details.aiBody') }}</p>
                </UiCollapse>
              </div>

              <!-- 2. Where -->
              <div v-else-if="part === 'where'" class="mt-6 space-y-6">
                <OrgEventWhereFields :model-value="f" :errors="errors">
                  <template #country-note>
                    <p v-if="currencyChange" class="mt-3 flex items-start gap-2 rounded-card bg-warn-tint p-3.5 text-sm text-warn" role="status"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span class="min-w-0">{{ t('builder.where.currencyChanged', currencyChange) }}</span></p>
                  </template>
                </OrgEventWhereFields>
                <div v-if="f.format !== 'online'" class="max-w-xs">
                  <UiFieldLabel for="vc" :label="t('builder.fields.venueCap')" :note="t('builder.fields.venueCapHint')" :hint="t('builder.fields.venueCapNote')" />
                  <input id="vc" :value="venueCap ?? ''" type="number" inputmode="numeric" min="1" :class="fieldCls" :placeholder="t('builder.fields.venueCapPlaceholder')" @input="venueCap = Number(($event.target as HTMLInputElement).value) || null">
                </div>
                <OrgEventStreamFields v-if="online" :model-value="f" :errors="errors" />
              </div>

              <!-- 3. When -->
              <div v-else-if="part === 'when'" class="mt-6">
                <OrgEventWhenFields :model-value="f" :errors="errors" future>
                  <p v-if="zoneFromCountry" class="mt-2 text-xs text-mute">{{ t('builder.when.zoneFromCountry', { country: countryName }) }}</p>
                </OrgEventWhenFields>
              </div>

              <!-- 4. Look and story -->
              <div v-else-if="part === 'story'" class="mt-6 space-y-8">
                <OrgEventCoverPicker v-model:image="f.image" :uploaded="coverPreview" :uploading="uploading" :progress="progress" :error="coverError" :note="coverNote" :disabled="working && !uploading" @pick="pickCover" @remove-upload="removeCover" />
                <OrgEventStoryFields :model-value="f" :errors="errors" />
              </div>

              <!-- 5. Tickets -->
              <div v-else-if="part === 'tickets'" class="mt-6">
                <p v-if="currencyChange" class="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card bg-warn-tint p-3.5 text-sm text-warn" role="status"><span class="flex min-w-0 items-start gap-2"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span class="min-w-0">{{ t('builder.where.currencyChanged', currencyChange) }}</span></span><button type="button" class="min-h-10 shrink-0 font-semibold underline underline-offset-4" @click="currencyChange = null">{{ t('builder.where.currencyOk') }}</button></p>
                <TierBuilder v-model="tiers" v-model:mode="ticketMode" :category="f.category" :currency="cur" :zone="f.timezone" :touched="!!tried.tickets" :limit="venueCap ?? undefined" />
                <p v-if="fieldErrs.tiers" class="mt-4 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ fieldErrs.tiers }}</p>
                <ul v-if="tried.tickets && tierErrs.length" class="mt-4 space-y-1 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in tierErrs" :key="e">{{ e }}</li></ul>
              </div>

              <!-- 6. Extras -->
              <div v-else-if="part === 'extras'" class="mt-6 space-y-8">
                <OrgEventExtras :model-value="f" :errors="errors" />
                <div>
                  <h3 class="font-display text-lg font-semibold">{{ t('builder.extras.goodToKnow') }}</h3>
                  <OrgEventInfoFields class="mt-3" :model-value="f" :errors="errors" />
                </div>
              </div>

              <!-- 7. Review and publish -->
              <div v-else class="mt-6 space-y-6">
                <div class="overflow-hidden rounded-panel ring-1 ring-line">
                  <img :src="cover" alt="" class="aspect-video w-full object-cover sm:aspect-[21/8]">
                  <div class="min-w-0 p-5 sm:p-6">
                    <p class="text-sm font-medium text-brand-ink [overflow-wrap:anywhere]">{{ categoryLabel(f.category) }} · {{ formatLabel(f.format) }}</p>
                    <h3 class="mt-1 font-display text-2xl font-semibold [overflow-wrap:anywhere]">{{ f.title || t('builder.preview.titlePlaceholder') }}</h3>
                    <p class="mt-1 text-mute [overflow-wrap:anywhere]">{{ [whenLine, whereLine].filter(Boolean).join(' · ') }}</p>
                    <p v-if="f.country" class="mt-2 flex items-center gap-2 text-sm text-mute"><UiFlag :country="f.country" /><span class="min-w-0 [overflow-wrap:anywhere]">{{ countryName }} · {{ cur }}</span></p>
                    <p v-if="f.summary.trim()" class="mt-3 text-sm text-ink-2 [overflow-wrap:anywhere]">{{ f.summary }}</p>
                  </div>
                </div>
                <div class="rounded-panel bg-tint p-5">
                  <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><h3 class="font-display text-lg font-semibold">{{ t('builder.review.ticketsTotal', people) }}</h3><button type="button" class="-my-2 inline-flex min-h-10 items-center text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="goPart('tickets')">{{ t('common.edit') }}</button></div>
                  <ul class="mt-2 divide-y divide-line text-sm">
                    <li v-for="x in tiers" :key="x.uid" class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2"><span class="min-w-0 font-semibold [overflow-wrap:anywhere]">{{ x.name }}<span v-if="x.hidden" class="font-normal text-mute"> · {{ t('orgEvents.tier.hiddenBadge') }}</span></span><span class="tabular text-mute">{{ tierLine(x) }}</span></li>
                  </ul>
                  <p v-if="!tiers.length" class="mt-2 text-sm text-mute">{{ t('builder.tiers.empty') }}</p>
                </div>

                <OrgEventLinkFields :model-value="f" :slug-error="errors.slug" />

                <div class="rounded-card bg-surface p-5 ring-1 ring-sep xl:hidden"><OrgEventReadiness :items="checklist" /></div>
                <div v-if="toFix.length" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">
                  <p class="font-semibold">{{ t('builder.review.toFix') }}</p>
                  <ul class="mt-2 space-y-2">
                    <li v-for="x in toFix" :key="x.part + x.text" class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"><span class="min-w-0">{{ x.text }}</span><button type="button" class="-my-1.5 inline-flex min-h-10 shrink-0 items-center gap-1 font-semibold underline underline-offset-4" @click="goPart(x.part)">{{ t(`builder.steps.${x.part}`) }}<ArrowRight class="h-3.5 w-3.5" aria-hidden /></button></li>
                  </ul>
                </div>
                <!-- Getting paid is set up on its own page and never stands in the way of publishing. -->
                <div v-if="paid" class="flex items-start gap-3 rounded-card bg-surface p-4 text-sm ring-1 ring-sep"><Wallet class="mt-0.5 h-4 w-4 shrink-0 text-mute" aria-hidden /><p class="min-w-0">{{ t('builder.review.payoutNote', { country: countryName, currency: cur }) }} <NuxtLink v-if="role === 'owner'" :to="orgPath('/organizer/payouts/accounts')" target="_blank" class="font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('builder.review.payoutLink') }}</NuxtLink></p></div>
                <div class="flex items-start gap-3 rounded-card bg-warn-tint p-4 text-sm text-warn"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('builder.review.publishNote') }}</div>
                <label v-if="aiDrafted" class="flex items-start gap-3 py-1.5 text-sm"><input v-model="reviewed" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"> {{ t('builder.review.reviewedCheck') }}</label>
              </div>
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
                <p class="mt-1 flex items-center gap-2 text-sm text-mute"><UiFlag v-if="f.country" :country="f.country" /><span class="min-w-0 [overflow-wrap:anywhere]">{{ whereLine || (f.format === 'online' ? '' : t('builder.fields.venue')) }}</span></p>
                <ul v-if="shownTiers.length" class="mt-3 flex flex-wrap gap-1.5"><li v-for="x in shownTiers" :key="x.uid" class="max-w-full truncate rounded-tag bg-surface px-2.5 py-1 text-xs font-medium ring-1 ring-line">{{ x.name || t('builder.preview.tier') }}<span v-if="x.groupSize > 1" class="text-mute"> · {{ x.groupSize }}</span></li></ul>
                <p class="mt-4 font-display text-lg font-semibold"><span class="mr-1.5 text-xs font-medium text-mute">{{ t('builder.preview.from') }}</span>{{ fromPrice === null ? '—' : naira(fromPrice, cur) }}</p>
              </div>
            </div>
            <div class="rounded-card bg-surface p-5 ring-1 ring-sep"><OrgEventReadiness :items="checklist" /></div>
          </div>
        </aside>
      </div>
    </div>

    <footer v-if="!done" class="shrink-0 border-t border-sep bg-paper/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:px-8">
      <div class="mx-auto flex min-w-0 max-w-[88rem] items-center justify-between gap-3">
        <UiAppButton v-if="step > 0" variant="soft" class="shrink-0" :disabled="working" @click="go(step - 1)">{{ t('common.back') }}</UiAppButton>
        <p class="hidden min-w-0 truncate text-sm text-mute md:block xl:hidden">{{ step < LAST ? t('builder.footer.nextUp', { name: steps[step + 1] }) : '' }}</p>
        <UiAppButton v-if="step < LAST" size="lg" class="ml-auto max-sm:flex-1" @click="next">{{ part === 'extras' && extrasEmpty ? t('builder.footer.skip') : t('common.continue') }}</UiAppButton>
        <UiAppButton v-else size="lg" class="ml-auto !whitespace-normal max-sm:flex-1" :disabled="working" @click="publish">{{ publishing ? t('builder.footer.publishing') : t('builder.footer.publish') }}</UiAppButton>
      </div>
    </footer>
    <OrgBorisSheet no-launcher />
    <OrgToaster />
    <UiConfirmHost />
  </div>
</template>
