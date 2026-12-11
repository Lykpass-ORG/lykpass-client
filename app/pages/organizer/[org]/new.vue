<script setup lang="ts">
import { categories } from '~/data/events'
import { Check, Circle, Info, Wand2, X } from 'lucide-vue-next'
import type { Category, EventFormat } from '~/types'
import type { DraftTier } from '~/composables/useCopilot'

definePageMeta({ layout: false })
const { t } = useI18n()
const orgPath = useOrgPath()
useHead({ title: () => t('builder.pageTitle') })
const org = useOrganizer()
const auth = useAuth()
const steps = computed(() => [t('builder.steps.describe'), t('builder.steps.details'), t('builder.steps.tickets'), t('builder.steps.review')])
const step = ref(0)
const touched = ref(false)
const thinking = ref(false)
const publishing = ref(false)
const dir = ref<'fwd' | 'back'>('fwd')
const back = () => { dir.value = 'back'; step.value-- }
const todayIso = (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}` })()
const categoryOptions = computed(() => categories.map((c) => ({ value: c as Category, label: categoryLabel(c as Category) })))
const formatOptions = computed(() => (['in-person', 'online', 'hybrid'] as const).map((v) => [v, formatLabel(v)] as const))

const brief = ref('')
const d = reactive({
  title: '', summary: '', description: '', category: 'Music' as Category, tags: '', ageGuidance: t('builder.defaults.ageAll'), format: 'in-person' as EventFormat,
  city: '', venue: '', address: '', date: '', start: '19:00', end: '22:00', refund: t('builder.defaults.refund'),
  streamSource: 'lykluk' as 'lykluk' | 'external', fallbackLink: '', replayDays: 0, joinOpens: 30, image: '/images/party-crowd.jpg',
})
const aiDrafted = ref(false)
const venueCap = ref<number | null>(null)
const reviewed = ref(false)
const mode = ref<'standard' | 'custom'>('standard')
const tiers = ref<DraftTier[]>([])
const images = ['/images/live-singer.jpg', '/images/party-crowd.jpg', '/images/festival-stage.jpg', '/images/dance-floor.jpg', '/images/crowd-golden.jpg', '/images/organizer-orange.jpg', '/images/waxprint-dancers.jpg', '/images/portrait-orange-blazer.jpg']
const online = computed(() => d.format !== 'in-person')

const generate = () => {
  if (brief.value.trim().length < 12) { touched.value = true; return }
  thinking.value = true
  setTimeout(() => {
    const r = draftFromBrief(brief.value)
    Object.assign(d, { title: r.title, summary: r.summary, description: r.description, category: r.category, tags: r.tags.join(', '), ageGuidance: r.ageGuidance, format: r.format, city: r.city || d.city })
    aiDrafted.value = true
    dir.value = 'fwd'
    thinking.value = false
    touched.value = false
    step.value = 1
  }, 1000)
}
const skip = () => { dir.value = 'fwd'; step.value = 1 }

const when = computed(() => (d.date ? new Date(`${d.date}T${d.start}:00+01:00`) : null))
const whenEnd = computed(() => {
  if (!d.date || !when.value) return null
  const e = new Date(`${d.date}T${d.end}:00+01:00`)
  // Events that run past midnight end the next day.
  return e < when.value ? new Date(e.getTime() + 86400000) : e
})
const overnight = computed(() => !!when.value && !!whenEnd.value && new Date(`${d.date}T${d.end}:00+01:00`) < when.value)
const errs = computed(() => {
  const e: string[] = []
  if (step.value >= 1) {
    if (!d.title.trim()) e.push(t('builder.errors.title'))
    if (d.description.trim().length < 20) e.push(t('builder.errors.description'))
    if (!d.date || !when.value || when.value.getTime() < Date.now()) e.push(t('builder.errors.date'))
    else if (whenEnd.value && whenEnd.value <= when.value) e.push(t('builder.errors.endSame'))
    else if (whenEnd.value && whenEnd.value.getTime() - when.value.getTime() > 86400000) e.push(t('builder.errors.max24h'))
    if (d.format !== 'online' && (!d.venue.trim() || !d.city.trim())) e.push(t('builder.errors.venue'))
    if (online.value && d.streamSource === 'external' && !/^https:\/\//.test(d.fallbackLink)) e.push(t('builder.errors.streamLink'))
  }
  return e
})
const people = computed(() => tiers.value.reduce((s, x) => s + x.capacity * x.groupSize, 0))
const tierErrs = computed(() => {
  const e: string[] = []
  if (!tiers.value.length) e.push(t('builder.errors.noTiers'))
  const names = tiers.value.map((x) => x.name.trim().toLowerCase())
  if (tiers.value.some((x) => !x.name.trim())) e.push(t('builder.errors.tierName'))
  if (new Set(names).size !== names.length) e.push(t('builder.errors.tierNamesUnique'))
  for (const x of tiers.value) {
    const name = x.name || t('builder.errors.aTier')
    if (x.maxPerOrder > x.capacity) e.push(t('builder.errors.maxPerOrder', { name }))
    if (x.groupSize < 1 || x.capacity < 1) e.push(t('builder.errors.minOne', { name }))
  }
  if (venueCap.value && people.value > venueCap.value) e.push(t('builder.errors.overCap', { people: people.value, cap: venueCap.value }))
  return e
})
const next = () => {
  touched.value = true
  if (step.value === 1 && errs.value.length) return
  if (step.value === 2 && tierErrs.value.length) return
  touched.value = false
  dir.value = 'fwd'
  step.value++
}
const canPublish = computed(() => !errs.value.length && !tierErrs.value.length && (!aiDrafted.value || reviewed.value))

// Autosave: everything typed is kept on this device, so leaving or refreshing never loses a draft.
const DRAFT_KEY = 'org:draft'
const savedAt = ref<number | null>(null)
const resume = ref<{ title: string; at: number } | null>(null)
const dirty = computed(() => !!(brief.value || d.title || d.description || tiers.value.length))
let saveT: ReturnType<typeof setTimeout> | undefined
const snapshot = () => ({ brief: brief.value, d: { ...d }, aiDrafted: aiDrafted.value, reviewed: false, mode: mode.value, tiers: tiers.value, step: step.value, venueCap: venueCap.value, at: Date.now() })
watch([brief, () => ({ ...d }), tiers, step, mode, venueCap, aiDrafted], () => {
  if (!dirty.value || published.value) return
  clearTimeout(saveT)
  saveT = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot())); savedAt.value = Date.now() } catch { /* private mode: no autosave */ } }, 700)
}, { deep: true })
const published = ref(false)
onMounted(() => { try { const raw = localStorage.getItem(DRAFT_KEY); if (raw) { const v = JSON.parse(raw); if (v?.at && (v.d?.title || v.brief || v.tiers?.length)) resume.value = { title: v.d?.title || v.brief?.slice(0, 40) || t('builder.resume.untitled'), at: v.at } } } catch { /* ignore */ } })
const resumeDraft = () => {
  try { const v = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}'); brief.value = v.brief ?? ''; Object.assign(d, v.d ?? {}); aiDrafted.value = !!v.aiDrafted; mode.value = v.mode ?? 'standard'; tiers.value = v.tiers ?? []; venueCap.value = v.venueCap ?? null; dir.value = 'fwd'; step.value = Math.min(v.step ?? 0, 3) } catch { /* ignore */ }
  resume.value = null
}
const discardDraft = () => { try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ } resume.value = null }
const ago = (at: number) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? t('builder.ago.justNow') : m < 60 ? t('builder.ago.minutes', { n: m }) : t('builder.ago.hours', { n: Math.round(m / 60) }) }

const toast = useToast()
const boris = useBorisOpen()
const flush = () => { if (dirty.value && !published.value) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot())); savedAt.value = Date.now() } catch { /* private mode */ } } }
const exit = () => { flush(); if (dirty.value && !published.value) toast.push(t('builder.toastSaved')); navigateTo(orgPath('/organizer')) }
const fromPrice = computed(() => { const open = tiers.value.filter((x) => x.capacity > 0); return open.length ? Math.min(...open.map((x) => x.price)) : null })
const checklist = computed(() => [
  { ok: !!d.title.trim(), label: t('builder.fields.title') },
  { ok: d.description.trim().length >= 20, label: t('builder.fields.description') },
  { ok: !!d.date && !!when.value && when.value.getTime() > Date.now(), label: t('builder.checklist.futureDate') },
  ...(d.format !== 'online' ? [{ ok: !!d.venue.trim() && !!d.city.trim(), label: t('builder.checklist.venueCity') }] : []),
  { ok: tiers.value.length > 0 && tierErrs.value.length === 0, label: t('builder.checklist.tiers') },
  ...(aiDrafted.value ? [{ ok: reviewed.value, label: t('builder.checklist.aiReviewed') }] : []),
])

/** Prices are typed in the currency of the organizer's country. */
const { countries, load: loadCountries } = useCountries()
onMounted(() => { void loadCountries() })
const currency = computed(() => {
  const code = auth.activeWorkspace.value?.country ?? auth.state.value.organizer?.country
  return countries.value?.find((c) => c.code === code)?.currency ?? 'NGN'
})
const eventsApi = useEvents()
const publish = async () => {
  if (!canPublish.value || publishing.value) return
  publishing.value = true
  try {
    const ev = await eventsApi.create({
      title: d.title.trim(), summary: d.summary.trim() || d.title.trim(), description: d.description.trim(), category: d.category,
      tags: d.tags.split(',').map((x) => x.trim()).filter(Boolean), format: d.format, city: d.format === 'online' ? 'Online' : d.city.trim(),
      venue: d.format === 'online' ? 'Lykluk Live' : d.venue.trim(), address: d.format === 'online' ? 'Join from your ticket' : d.address.trim(),
      starts_at: when.value!.toISOString(), ends_at: whenEnd.value!.toISOString(), image_url: d.image || null, age_guidance: d.ageGuidance, refund_policy: d.refund, parking: false,
      stream: online.value ? { source: d.streamSource, join_opens_minutes_before: d.joinOpens, replay_days: d.replayDays || null } : null,
      tiers: tiers.value.map((x) => ({ name: x.name.trim(), preset: x.preset, groupSize: x.groupSize, capacity: x.capacity, description: x.description || t(x.groupSize > 1 ? 'builder.defaults.groupTicket' : 'builder.defaults.oneEntry'), price: x.price, maxPerOrder: x.maxPerOrder,
        perks: x.groupSize > 1 ? [t('builder.presets.perks.entries', { n: x.groupSize })] : [t('builder.presets.perks.entry')] })),
    }, currency.value)
    published.value = true
    clearTimeout(saveT)
    try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
    await navigateTo({ path: orgPath('/organizer'), query: { published: ev.slug } })
  } catch (err) {
    toast.push(isApiError(err) && err.message ? err.message : t('auth.err.network'), { tone: 'bad' })
  } finally { publishing.value = false }
}
const inputCls = 'mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3 field-draw focus:outline-none'

</script>

<template>
  <div class="flex h-dvh flex-col bg-paper text-ink">
    <a href="#wiz" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-ctl focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ t('builder.skipToForm') }}</a>
    <header class="flex min-h-14 shrink-0 items-center gap-3 border-b border-sep px-3 sm:px-6 md:h-[4.75rem]">
      <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink/80 hover:bg-tint" :aria-label="t('builder.exit')" :title="t('builder.exit')" @click="exit"><X class="h-5 w-5" aria-hidden /></button>
      <div class="min-w-0 md:w-56 md:shrink-0"><p class="truncate text-sm font-semibold">{{ d.title || t('builder.newEvent') }}</p><p class="text-xs text-mute" aria-live="polite">{{ savedAt ? t('builder.savedOnDevice') : t('builder.notSaved') }}</p></div>
      <div class="mx-auto hidden w-full max-w-xl px-4 md:block"><OrgWizardStepper :steps="steps" :current="step" /></div>
      <div class="ml-auto flex items-center gap-1"><button type="button" class="grid h-10 w-10 place-items-center rounded-full hover:bg-tint" :aria-label="t('builder.askBoris')" aria-haspopup="dialog" @click="boris = true"><BrandBoris :size="26" /></button><ThemeToggle class="!h-10 !w-10" /></div>
    </header>
    <div class="shrink-0 px-4 pb-1 pt-3 md:hidden"><OrgWizardStepper :steps="steps" :current="step" /></div>

    <div id="wiz" class="min-h-0 flex-1 overflow-y-auto" tabindex="-1">
      <div class="mx-auto grid max-w-[88rem] gap-12 px-4 py-8 sm:px-8 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div class="mx-auto w-full max-w-3xl xl:mx-0 xl:max-w-none">
    <div v-if="resume" class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-card bg-grp p-4" role="status"><p class="text-sm"><span class="font-semibold">{{ t('builder.resume.saved') }}</span> {{ resume.title }} <span class="text-mute">· {{ ago(resume.at) }}</span></p><div class="flex gap-2"><UiAppButton @click="resumeDraft">{{ t('builder.resume.resume') }}</UiAppButton><UiAppButton variant="soft" @click="discardDraft">{{ t('builder.resume.discard') }}</UiAppButton></div></div>

    <Transition :name="dir" mode="out-in">
    <section v-if="step === 0" key="s0" class="mt-8 rounded-panel bg-tint p-5 sm:p-8" aria-labelledby="s0">
      <h2 id="s0" class="flex items-center gap-3 font-display text-2xl font-semibold"><BrandBoris :size="40" :thinking="thinking" /> {{ t('builder.describe.title') }}</h2>
      <p class="mt-2 text-mute">{{ t('builder.describe.intro') }}</p>
      <label for="brief" class="sr-only">{{ t('builder.describe.label') }}</label>
      <textarea id="brief" v-model="brief" rows="4" class="mt-4 w-full rounded-panel border border-line bg-surface p-4 field-draw focus:outline-none" :placeholder="t('builder.describe.placeholder')" />
      <p v-if="touched && brief.trim().length < 12" class="mt-1 text-sm text-bad">{{ t('builder.describe.tooShort') }}</p>
      <div class="mt-4 flex flex-wrap items-center gap-3">
        <UiAppButton size="lg" :disabled="thinking" @click="generate"><Wand2 class="h-4 w-4" aria-hidden /> {{ thinking ? t('builder.describe.drafting') : t('builder.describe.draft') }}</UiAppButton>
        <button type="button" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="skip">{{ t('builder.describe.skip') }}</button>
      </div>
    </section>

    <section v-else-if="step === 1" key="s1" class="mt-8 space-y-6" aria-labelledby="s1">
      <h2 id="s1" class="font-display text-2xl font-semibold">{{ t('builder.details.title') }}</h2>
      <UiCollapse v-if="aiDrafted" id="wizard-ai-note" :title="t('builder.details.aiTitle')" ai :hint="t('builder.details.aiHint')"><p class="text-sm text-mute">{{ t('builder.details.aiBody') }}</p></UiCollapse>
      <div><label for="t" class="text-sm font-medium">{{ t('builder.fields.title') }}</label><input id="t" v-model="d.title" :class="inputCls" /></div>
      <div><label for="sm" class="text-sm font-medium">{{ t('builder.fields.summary') }}</label><input id="sm" v-model="d.summary" :class="inputCls" /></div>
      <div><label for="ds" class="text-sm font-medium">{{ t('builder.fields.description') }}</label><textarea id="ds" v-model="d.description" rows="6" :class="inputCls" /></div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label for="cat" class="text-sm font-medium">{{ t('builder.fields.category') }}</label><UiAppSelect id="cat" v-model="d.category" :options="categoryOptions" :label="t('builder.fields.category')" class="mt-1.5" /></div>
        <div><label for="age" class="text-sm font-medium">{{ t('builder.fields.ageGuidance') }}</label><input id="age" v-model="d.ageGuidance" :class="inputCls" /></div>
      </div>
      <div><label for="tg" class="text-sm font-medium">{{ t('builder.fields.tags') }} <span class="font-normal text-mute">{{ t('builder.fields.tagsHint') }}</span></label><input id="tg" v-model="d.tags" :class="inputCls" /></div>

      <fieldset><legend class="text-sm font-semibold">{{ t('builder.fields.format') }}</legend>
        <div class="mt-2 flex flex-wrap gap-2"><label v-for="[v, l] in formatOptions" :key="v" class="cursor-pointer rounded-ctl border border-line px-5 py-2.5 text-sm font-medium has-[:checked]:border-pick has-[:checked]:bg-pick has-[:checked]:text-on-pick"><input v-model="d.format" type="radio" name="fmt" :value="v" class="sr-only" /> {{ l }}</label></div>
      </fieldset>
      <div v-if="d.format !== 'online'" class="grid gap-4 sm:grid-cols-2">
        <div><label for="vn" class="text-sm font-medium">{{ t('builder.fields.venue') }}</label><input id="vn" v-model="d.venue" :class="inputCls" /></div>
        <div><label for="ct" class="text-sm font-medium">{{ t('builder.fields.city') }}</label><input id="ct" v-model="d.city" :class="inputCls" /></div>
        <div class="sm:col-span-2"><label for="ad" class="text-sm font-medium">{{ t('builder.fields.address') }}</label><input id="ad" v-model="d.address" :class="inputCls" /></div>
      </div>
      <div class="grid gap-4 sm:grid-cols-3">
        <div><label for="dt" class="text-sm font-medium">{{ t('builder.fields.date') }}</label><UiAppDatePicker id="dt" v-model="d.date" :min="todayIso" :label="t('builder.fields.dateLabel')" :placeholder="t('ui.datePicker.choose')" class="mt-1.5" /></div>
        <div><label for="st" class="text-sm font-medium">{{ t('builder.fields.starts') }}</label><UiAppTimePicker id="st" v-model="d.start" :label="t('builder.fields.startLabel')" class="mt-1.5" /></div>
        <div><label for="en" class="text-sm font-medium">{{ t('builder.fields.ends') }}</label><UiAppTimePicker id="en" v-model="d.end" :label="t('builder.fields.endLabel')" class="mt-1.5" /></div>
      </div>
      <p class="-mt-3 text-xs text-mute">{{ t('builder.fields.lagosTime') }} <span v-if="overnight" class="font-semibold text-brand-ink">{{ t('builder.fields.overnight') }}</span></p>
      <div v-if="d.format !== 'online'" class="max-w-xs"><label for="vc" class="text-sm font-medium">{{ t('builder.fields.venueCap') }} <span class="font-normal text-mute">{{ t('builder.fields.venueCapHint') }}</span></label><input id="vc" :value="venueCap ?? ''" type="number" min="1" :class="inputCls" :placeholder="t('builder.fields.venueCapPlaceholder')" @input="venueCap = Number(($event.target as HTMLInputElement).value) || null" /><p class="mt-1 text-xs text-mute">{{ t('builder.fields.venueCapNote') }}</p></div>
      <div><label for="rf" class="text-sm font-medium">{{ t('builder.fields.refund') }}</label><input id="rf" v-model="d.refund" :class="inputCls" /></div>

      <section v-if="online" class="rounded-panel bg-night p-5 text-white" aria-labelledby="sr">
        <h3 id="sr" class="font-display text-xl font-semibold">{{ t('builder.stream.title') }}</h3>
        <div class="mt-3 space-y-2">
          <label class="flex cursor-pointer gap-3 rounded-card bg-white/10 p-3 has-[:checked]:ring-2 has-[:checked]:ring-white"><input v-model="d.streamSource" type="radio" value="lykluk" class="mt-1 accent-[var(--brand)]" /><span><span class="block font-semibold">{{ t('builder.stream.lykluk') }}</span><span class="block text-sm text-mute-on-ink">{{ t('builder.stream.lyklukBody') }} {{ org.lyklukLinked ? t('builder.stream.linked') : t('builder.stream.notLinked') }}</span></span></label>
          <label class="flex cursor-pointer gap-3 rounded-card bg-white/10 p-3 has-[:checked]:ring-2 has-[:checked]:ring-white"><input v-model="d.streamSource" type="radio" value="external" class="mt-1 accent-[var(--brand)]" /><span><span class="block font-semibold">{{ t('builder.stream.external') }}</span><span class="block text-sm text-mute-on-ink">{{ t('builder.stream.externalBody') }}</span></span></label>
        </div>
        <div v-if="d.streamSource === 'external'" class="mt-3"><label for="fl" class="text-sm font-medium">{{ t('builder.stream.link') }}</label><input id="fl" v-model="d.fallbackLink" class="mt-1.5 w-full rounded-card border border-white/20 bg-white/10 px-4 py-3 text-white field-draw focus:outline-none" placeholder="https://" /></div>
        <div class="mt-3 grid grid-cols-2 gap-3"><div><label for="jo" class="text-sm font-medium">{{ t('builder.stream.joinOpens') }}</label><input id="jo" v-model.number="d.joinOpens" type="number" min="0" class="mt-1.5 w-full rounded-card border border-white/20 bg-white/10 px-4 py-3 text-white" /></div><div><label for="rp" class="text-sm font-medium">{{ t('builder.stream.replay') }}</label><input id="rp" v-model.number="d.replayDays" type="number" min="0" class="mt-1.5 w-full rounded-card border border-white/20 bg-white/10 px-4 py-3 text-white" /></div></div>
      </section>

      <fieldset><legend class="text-sm font-semibold">{{ t('builder.fields.coverPhoto') }}</legend>
        <div class="mt-2 grid grid-cols-4 gap-2"><label v-for="img in images" :key="img" class="cursor-pointer overflow-hidden rounded-card ring-1 ring-line has-[:checked]:ring-2 has-[:checked]:ring-ink"><input v-model="d.image" type="radio" name="img" :value="img" class="sr-only" /><img :src="img" alt="" class="aspect-square w-full object-cover" /></label></div>
      </fieldset>
      <ul v-if="touched && errs.length" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in errs" :key="e">{{ e }}</li></ul>
    </section>

    <section v-else-if="step === 2" key="s2" class="mt-8" aria-labelledby="s2">
      <h2 id="s2" class="font-display text-2xl font-semibold">{{ t('builder.tickets.title') }}</h2>
      <p class="mb-5 mt-1 text-mute">{{ t('builder.tickets.intro') }}</p>
      <TierBuilder v-model="tiers" v-model:mode="mode" :category="d.category" :currency="currency" :touched="touched" :limit="venueCap ?? undefined" />
      <ul v-if="touched && tierErrs.length" class="mt-4 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in tierErrs" :key="e">{{ e }}</li></ul>
    </section>

    <section v-else key="s3" class="mt-8 space-y-6" aria-labelledby="s3">
      <h2 id="s3" class="font-display text-2xl font-semibold">{{ t('builder.review.title') }}</h2>
      <div class="overflow-hidden rounded-panel ring-1 ring-line">
        <img :src="d.image" alt="" class="aspect-[21/8] w-full object-cover" />
        <div class="p-5 sm:p-6">
          <p class="text-sm font-medium text-brand-ink">{{ categoryLabel(d.category) }} · {{ formatLabel(d.format) }}</p>
          <h3 class="mt-1 font-display text-2xl font-semibold">{{ d.title }}</h3>
          <p class="mt-1 text-mute">{{ when ? fmtDate(when.toISOString(), { weekday: 'long', day: 'numeric', month: 'long' }) : '' }} · {{ d.start }}–{{ d.end }} · {{ d.format === 'online' ? formatLabel('online') : `${d.venue}, ${d.city}` }}</p>
          <p class="mt-3 whitespace-pre-line text-sm text-ink-2">{{ d.description }}</p>
        </div>
      </div>
      <div class="rounded-panel bg-tint p-5">
        <h3 class="font-display text-lg font-semibold">{{ t('builder.review.ticketsTotal', people) }}</h3>
        <ul class="mt-2 divide-y divide-line text-sm">
          <li v-for="x in tiers" :key="x.uid" class="flex items-center justify-between gap-3 py-2"><span><span class="font-semibold">{{ x.name }}</span> <span class="text-mute">{{ t('builder.review.tierMeta', { size: x.groupSize, cap: x.capacity }) }}</span></span><span class="tabular">{{ naira(x.price, currency) }}</span></li>
        </ul>
      </div>
      <div class="flex items-start gap-3 rounded-card bg-warn-tint p-4 text-sm text-warn"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('builder.review.publishNote') }}</div>
      <label v-if="aiDrafted" class="flex items-start gap-3 text-sm"><input v-model="reviewed" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> {{ t('builder.review.reviewedCheck') }}</label>
      <ul v-if="errs.length || tierErrs.length" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in [...errs, ...tierErrs]" :key="e">{{ e }}</li></ul>
    </section>

    </Transition>

        </div>

        <aside class="hidden xl:block" :aria-label="t('builder.preview.label')">
          <div class="sticky top-2 space-y-4">
            <p class="px-1 text-xs font-semibold text-mute">{{ t('builder.preview.label') }}</p>
            <div class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
              <div class="relative aspect-[16/10] overflow-hidden bg-tint"><img :src="d.image" alt="" class="h-full w-full object-cover" /><span v-if="d.format !== 'in-person'" class="absolute left-3 top-3 rounded-tag bg-night/85 px-2.5 py-1 text-xs font-semibold text-white">{{ formatLabel(d.format) }}</span></div>
              <div class="p-5">
                <p class="text-[0.82rem] font-medium text-brand-ink">{{ when ? `${fmtDate(when.toISOString())} · ${d.start}` : t('builder.preview.pickDate') }}</p>
                <h3 class="mt-1.5 font-display text-xl font-semibold leading-tight">{{ d.title || t('builder.preview.titlePlaceholder') }}</h3>
                <p class="mt-1 text-sm text-mute">{{ d.format === 'online' ? formatLabel('online') : (d.venue || t('builder.fields.venue')) + (d.city ? ', ' + d.city : '') }}</p>
                <ul v-if="tiers.length" class="mt-3 flex flex-wrap gap-1.5"><li v-for="x in tiers" :key="x.uid" class="rounded-tag bg-surface px-2.5 py-1 text-xs font-medium ring-1 ring-line">{{ x.name || t('builder.preview.tier') }}<span v-if="x.groupSize > 1" class="text-mute"> · {{ x.groupSize }}</span></li></ul>
                <p class="mt-4 font-display text-lg font-semibold"><span class="text-xs font-medium text-mute">{{ t('builder.preview.from') }} </span>{{ fromPrice === null ? '—' : naira(fromPrice, currency) }}</p>
              </div>
            </div>
            <div class="rounded-card bg-surface ring-1 ring-sep p-5">
              <p class="font-display text-base font-semibold">{{ t('builder.preview.checklistTitle') }}</p>
              <ul class="mt-3 space-y-2 text-sm"><li v-for="c in checklist" :key="c.label" class="flex items-center gap-2.5" :class="c.ok ? '' : 'text-mute'"><Check v-if="c.ok" class="h-4 w-4 text-ok" aria-hidden /><Circle v-else class="h-4 w-4" aria-hidden />{{ c.label }}</li></ul>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <footer v-if="step > 0" class="shrink-0 border-t border-sep bg-paper/90 px-4 py-3 backdrop-blur-xl sm:px-8">
      <div class="mx-auto flex max-w-[88rem] items-center justify-between gap-3">
        <UiAppButton variant="soft" @click="back">{{ t('common.back') }}</UiAppButton>
        <p class="hidden text-sm text-mute sm:block">{{ t('builder.footer.stepOf', { n: step + 1, total: steps.length, name: steps[step] }) }}</p>
        <UiAppButton v-if="step < 3" size="lg" @click="next">{{ t('common.continue') }}</UiAppButton>
        <UiAppButton v-else size="lg" :disabled="!canPublish || publishing" @click="publish">{{ publishing ? t('builder.footer.publishing') : t('builder.footer.publish') }}</UiAppButton>
      </div>
    </footer>
    <OrgBorisSheet :lift="step > 0" />
    <OrgToaster />
  </div>
</template>
