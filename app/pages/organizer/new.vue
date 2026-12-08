<script setup lang="ts">
import { events, categories } from '~/data/events'
import { moderationCheck } from '~/composables/useEventOps'
import { Check, Circle, Info, Wand2, X } from 'lucide-vue-next'
import type { Category, EventFormat, LykEvent } from '~/types'
import type { DraftTier } from '~/composables/useCopilot'

definePageMeta({ layout: false })
useHead({ title: 'Create event · Lykpass' })
const org = useOrganizer()
const steps = ['Describe', 'Details', 'Tickets', 'Review'] as const
const step = ref(0)
const touched = ref(false)
const thinking = ref(false)
const publishing = ref(false)
const dir = ref<'fwd' | 'back'>('fwd')
const back = () => { dir.value = 'back'; step.value-- }
const todayIso = (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}` })()
const categoryOptions = computed(() => categories.map((c) => ({ value: c as Category, label: c })))

const brief = ref('')
const d = reactive({
  title: '', summary: '', description: '', category: 'Music' as Category, tags: '', ageGuidance: 'All ages.', format: 'in-person' as EventFormat,
  city: '', venue: '', address: '', date: '', start: '19:00', end: '22:00', refund: 'Full refund up to 7 days before the event.',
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
    if (!d.title.trim()) e.push('Add a title')
    if (d.description.trim().length < 20) e.push('Describe the event (at least a sentence)')
    if (!d.date || !when.value || when.value.getTime() < Date.now()) e.push('Pick a date in the future')
    else if (whenEnd.value && whenEnd.value <= when.value) e.push('End time must be different from the start')
    else if (whenEnd.value && whenEnd.value.getTime() - when.value.getTime() > 86400000) e.push('Events can run for up to 24 hours')
    if (d.format !== 'online' && (!d.venue.trim() || !d.city.trim())) e.push('Add the venue and city')
    if (online.value && d.streamSource === 'external' && !/^https:\/\//.test(d.fallbackLink)) e.push('Add the https:// link to your external stream')
  }
  return e
})
const people = computed(() => tiers.value.reduce((s, t) => s + t.capacity * t.groupSize, 0))
const tierErrs = computed(() => {
  const e: string[] = []
  if (!tiers.value.length) e.push('Add at least one ticket tier')
  const names = tiers.value.map((t) => t.name.trim().toLowerCase())
  if (tiers.value.some((t) => !t.name.trim())) e.push('Every tier needs a name')
  if (new Set(names).size !== names.length) e.push('Tier names must be different')
  for (const t of tiers.value) {
    if (t.maxPerOrder > t.capacity) e.push(`${t.name || 'A tier'}: max per order can't be more than the tickets you're selling`)
    if (t.groupSize < 1 || t.capacity < 1) e.push(`${t.name || 'A tier'}: people per ticket and tickets to sell must be at least 1`)
  }
  if (venueCap.value && people.value > venueCap.value) e.push(`Your tickets admit ${people.value} people but the venue holds ${venueCap.value}. Lower the tickets to sell or raise the venue capacity.`)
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
onMounted(() => { try { const raw = localStorage.getItem(DRAFT_KEY); if (raw) { const v = JSON.parse(raw); if (v?.at && (v.d?.title || v.brief || v.tiers?.length)) resume.value = { title: v.d?.title || v.brief?.slice(0, 40) || 'Untitled draft', at: v.at } } } catch { /* ignore */ } })
const resumeDraft = () => {
  try { const v = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}'); brief.value = v.brief ?? ''; Object.assign(d, v.d ?? {}); aiDrafted.value = !!v.aiDrafted; mode.value = v.mode ?? 'standard'; tiers.value = v.tiers ?? []; venueCap.value = v.venueCap ?? null; dir.value = 'fwd'; step.value = Math.min(v.step ?? 0, 3) } catch { /* ignore */ }
  resume.value = null
}
const discardDraft = () => { try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ } resume.value = null }
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago` }

const toast = useToast()
const boris = useBorisOpen()
const flush = () => { if (dirty.value && !published.value) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot())); savedAt.value = Date.now() } catch { /* private mode */ } } }
const exit = () => { flush(); if (dirty.value && !published.value) toast.push('Draft saved. Pick it up any time from Create event.'); navigateTo('/organizer') }
const fromPrice = computed(() => { const open = tiers.value.filter((t) => t.capacity > 0); return open.length ? Math.min(...open.map((t) => t.price)) : null })
const checklist = computed(() => [
  { ok: !!d.title.trim(), label: 'Title' },
  { ok: d.description.trim().length >= 20, label: 'Description' },
  { ok: !!d.date && !!when.value && when.value.getTime() > Date.now(), label: 'Date in the future' },
  ...(d.format !== 'online' ? [{ ok: !!d.venue.trim() && !!d.city.trim(), label: 'Venue and city' }] : []),
  { ok: tiers.value.length > 0 && tierErrs.value.length === 0, label: 'Ticket tiers' },
  ...(aiDrafted.value ? [{ ok: reviewed.value, label: 'AI-assisted text reviewed' }] : []),
])

const publish = async () => {
  if (!canPublish.value) return
  publishing.value = true
  await new Promise((r) => setTimeout(r, 700))
  const base = d.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event'
  let slug = base, n = 2
  while (events.some((x) => x.slug === slug)) slug = `${base}-${n++}`
  const ev: LykEvent = {
    id: `evt_${Date.now()}`, slug, title: d.title.trim(), summary: d.summary.trim() || d.title.trim(), description: d.description.trim(), category: d.category,
    tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean), format: d.format, status: 'scheduled', city: d.format === 'online' ? 'Online' : d.city.trim(),
    venue: d.format === 'online' ? 'Lykluk Live' : d.venue.trim(), address: d.format === 'online' ? 'Join from your ticket' : d.address.trim(), startsAt: when.value!.toISOString(), endsAt: whenEnd.value!.toISOString(),
    image: d.image, organizer: { name: ORG_NAME, verified: true, events: 13 }, ageGuidance: d.ageGuidance, refundPolicy: d.refund, parking: false, popularity: 40,
    stream: online.value ? { source: d.streamSource, joinOpensMinutesBefore: d.joinOpens, replayDays: d.replayDays || undefined } : undefined,
    tiers: tiers.value.map((t, i) => ({ id: `t${i + 1}`, name: t.name.trim(), preset: t.preset, groupSize: t.groupSize, capacity: t.capacity, description: t.description || (t.groupSize > 1 ? 'Group ticket' : 'One entry'), price: t.price, remaining: t.capacity, maxPerOrder: t.maxPerOrder,
      perks: t.groupSize > 1 ? [`${t.groupSize} entries`] : ['Entry'] })),
  }
  ev.moderation = moderationCheck(ev)
  events.push(ev)
  org.value.published.push(ev)
  published.value = true
  clearTimeout(saveT)
  try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
  await navigateTo({ path: '/organizer', query: { published: slug } })
}
const inputCls = 'mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 focus:border-brand focus:outline-none'

</script>

<template>
  <div class="flex h-dvh flex-col bg-paper text-ink">
    <a href="#wiz" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">Skip to the form</a>
    <header class="flex min-h-14 shrink-0 items-center gap-3 border-b border-sep px-3 sm:px-6 md:h-[4.75rem]">
      <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink/80 hover:bg-tint" aria-label="Save draft and exit" title="Save draft and exit" @click="exit"><X class="h-5 w-5" aria-hidden /></button>
      <div class="min-w-0 md:w-56 md:shrink-0"><p class="truncate text-sm font-semibold">{{ d.title || 'New event' }}</p><p class="text-xs text-mute" aria-live="polite">{{ savedAt ? 'Draft saved on this device' : 'Not saved yet' }}</p></div>
      <div class="mx-auto hidden w-full max-w-xl px-4 md:block"><OrgWizardStepper :steps="steps" :current="step" /></div>
      <div class="ml-auto flex items-center gap-1"><button type="button" class="grid h-10 w-10 place-items-center rounded-full hover:bg-tint" aria-label="Ask Boris" aria-haspopup="dialog" @click="boris = true"><BrandBoris :size="26" /></button><ThemeToggle class="!h-10 !w-10" /></div>
    </header>
    <div class="shrink-0 px-4 pb-1 pt-3 md:hidden"><OrgWizardStepper :steps="steps" :current="step" /></div>

    <div id="wiz" class="min-h-0 flex-1 overflow-y-auto" tabindex="-1">
      <div class="mx-auto grid max-w-[88rem] gap-12 px-4 py-8 sm:px-8 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div class="mx-auto w-full max-w-3xl xl:mx-0 xl:max-w-none">
    <div v-if="resume" class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-grp p-4" role="status"><p class="text-sm"><span class="font-semibold">You have a saved draft:</span> {{ resume.title }} <span class="text-mute">· {{ ago(resume.at) }}</span></p><div class="flex gap-2"><UiAppButton @click="resumeDraft">Resume</UiAppButton><UiAppButton variant="soft" @click="discardDraft">Discard</UiAppButton></div></div>

    <Transition :name="dir" mode="out-in">
    <section v-if="step === 0" key="s0" class="mt-8 rounded-[var(--radius-panel)] bg-tint p-5 sm:p-8" aria-labelledby="s0">
      <h2 id="s0" class="flex items-center gap-3 font-display text-2xl font-bold"><BrandBoris :size="40" :thinking="thinking" /> Describe your event in a sentence</h2>
      <p class="mt-2 text-mute">Boris drafts the title, description, tags, category and age guidance. You review and edit everything before it goes anywhere.</p>
      <label for="brief" class="sr-only">Describe your event</label>
      <textarea id="brief" v-model="brief" rows="4" class="mt-4 w-full rounded-3xl border border-line bg-surface p-4 focus:border-brand focus:outline-none" placeholder="A rooftop jazz night in Lagos with a live quartet, small plates and a view of the skyline" />
      <p v-if="touched && brief.trim().length < 12" class="mt-1 text-sm text-bad">Add a little more detail, a sentence is enough.</p>
      <div class="mt-4 flex flex-wrap items-center gap-3">
        <UiAppButton size="lg" :disabled="thinking" @click="generate"><Wand2 class="h-4 w-4" aria-hidden /> {{ thinking ? 'Drafting…' : 'Draft with AI' }}</UiAppButton>
        <button type="button" class="text-sm font-semibold text-brand-ink hover:underline" @click="skip">Skip, I'll write it myself</button>
      </div>
    </section>

    <section v-else-if="step === 1" key="s1" class="mt-8 space-y-6" aria-labelledby="s1">
      <h2 id="s1" class="font-display text-2xl font-bold">Event details</h2>
      <UiCollapse v-if="aiDrafted" id="wizard-ai-note" title="AI-assisted draft" ai hint="Review before publishing"><p class="text-sm text-mute">Boris drafted the title, description, tags, category and age guidance from your sentence. Read it through and change anything. Nothing is published until you do it yourself.</p></UiCollapse>
      <div><label for="t" class="text-sm font-semibold">Title</label><input id="t" v-model="d.title" :class="inputCls" /></div>
      <div><label for="sm" class="text-sm font-semibold">One-line summary</label><input id="sm" v-model="d.summary" :class="inputCls" /></div>
      <div><label for="ds" class="text-sm font-semibold">Description</label><textarea id="ds" v-model="d.description" rows="6" :class="inputCls" /></div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label for="cat" class="text-sm font-semibold">Category</label><UiAppSelect id="cat" v-model="d.category" :options="categoryOptions" label="Category" class="mt-1.5" /></div>
        <div><label for="age" class="text-sm font-semibold">Age guidance</label><input id="age" v-model="d.ageGuidance" :class="inputCls" /></div>
      </div>
      <div><label for="tg" class="text-sm font-semibold">Tags <span class="font-normal text-mute">(comma separated)</span></label><input id="tg" v-model="d.tags" :class="inputCls" /></div>

      <fieldset><legend class="text-sm font-semibold">Format</legend>
        <div class="mt-2 flex flex-wrap gap-2"><label v-for="[v, l] in [['in-person', 'In person'], ['online', 'Online'], ['hybrid', 'Hybrid']]" :key="v" class="cursor-pointer rounded-full border border-line px-5 py-2.5 text-sm font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-on-brand"><input v-model="d.format" type="radio" name="fmt" :value="v" class="sr-only" /> {{ l }}</label></div>
      </fieldset>
      <div v-if="d.format !== 'online'" class="grid gap-4 sm:grid-cols-2">
        <div><label for="vn" class="text-sm font-semibold">Venue</label><input id="vn" v-model="d.venue" :class="inputCls" /></div>
        <div><label for="ct" class="text-sm font-semibold">City</label><input id="ct" v-model="d.city" :class="inputCls" /></div>
        <div class="sm:col-span-2"><label for="ad" class="text-sm font-semibold">Address</label><input id="ad" v-model="d.address" :class="inputCls" /></div>
      </div>
      <div class="grid gap-4 sm:grid-cols-3">
        <div><label for="dt" class="text-sm font-semibold">Date</label><UiAppDatePicker id="dt" v-model="d.date" :min="todayIso" label="Event date" placeholder="Choose a date" class="mt-1.5" /></div>
        <div><label for="st" class="text-sm font-semibold">Starts</label><UiAppTimePicker id="st" v-model="d.start" label="Start time" class="mt-1.5" /></div>
        <div><label for="en" class="text-sm font-semibold">Ends</label><UiAppTimePicker id="en" v-model="d.end" label="End time" class="mt-1.5" /></div>
      </div>
      <p class="-mt-3 text-xs text-mute">All times are Lagos time (WAT). <span v-if="overnight" class="font-semibold text-brand-ink">This event ends the next day.</span></p>
      <div v-if="d.format !== 'online'" class="max-w-xs"><label for="vc" class="text-sm font-semibold">Venue capacity <span class="font-normal text-mute">(people, optional)</span></label><input id="vc" :value="venueCap ?? ''" type="number" min="1" :class="inputCls" placeholder="e.g. 500" @input="venueCap = Number(($event.target as HTMLInputElement).value) || null" /><p class="mt-1 text-xs text-mute">We'll warn you if your tickets admit more people than the room holds.</p></div>
      <div><label for="rf" class="text-sm font-semibold">Refund policy</label><input id="rf" v-model="d.refund" :class="inputCls" /></div>

      <section v-if="online" class="rounded-3xl bg-night p-5 text-white" aria-labelledby="sr">
        <h3 id="sr" class="font-display text-xl font-bold">Stream</h3>
        <div class="mt-3 space-y-2">
          <label class="flex cursor-pointer gap-3 rounded-2xl bg-white/10 p-3 has-[:checked]:ring-2 has-[:checked]:ring-brand"><input v-model="d.streamSource" type="radio" value="lykluk" class="mt-1 accent-[var(--brand)]" /><span><span class="block font-semibold">Lykluk Live (default)</span><span class="block text-sm text-mute-on-ink">Ticket holders join from their ticket. {{ org.lyklukLinked ? 'Your Lykluk account is linked.' : 'You still need to link your Lykluk account in the Stream hub.' }}</span></span></label>
          <label class="flex cursor-pointer gap-3 rounded-2xl bg-white/10 p-3 has-[:checked]:ring-2 has-[:checked]:ring-brand"><input v-model="d.streamSource" type="radio" value="external" class="mt-1 accent-[var(--brand)]" /><span><span class="block font-semibold">External stream link</span><span class="block text-sm text-mute-on-ink">Shown only to ticket holders who pass access checks.</span></span></label>
        </div>
        <div v-if="d.streamSource === 'external'" class="mt-3"><label for="fl" class="text-sm font-semibold">Stream link</label><input id="fl" v-model="d.fallbackLink" class="mt-1.5 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-white focus:border-brand focus:outline-none" placeholder="https://" /></div>
        <div class="mt-3 grid grid-cols-2 gap-3"><div><label for="jo" class="text-sm font-semibold">Join opens (min before)</label><input id="jo" v-model.number="d.joinOpens" type="number" min="0" class="mt-1.5 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-white" /></div><div><label for="rp" class="text-sm font-semibold">Replay (days, 0 = none)</label><input id="rp" v-model.number="d.replayDays" type="number" min="0" class="mt-1.5 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-white" /></div></div>
      </section>

      <fieldset><legend class="text-sm font-semibold">Cover photo</legend>
        <div class="mt-2 grid grid-cols-4 gap-2"><label v-for="img in images" :key="img" class="cursor-pointer overflow-hidden rounded-2xl ring-1 ring-line has-[:checked]:ring-4 has-[:checked]:ring-brand"><input v-model="d.image" type="radio" name="img" :value="img" class="sr-only" /><img :src="img" alt="" class="aspect-square w-full object-cover" /></label></div>
      </fieldset>
      <ul v-if="touched && errs.length" class="rounded-2xl bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in errs" :key="e">{{ e }}</li></ul>
    </section>

    <section v-else-if="step === 2" key="s2" class="mt-8" aria-labelledby="s2">
      <h2 id="s2" class="font-display text-2xl font-bold">Tickets</h2>
      <p class="mb-5 mt-1 text-mute">Offer individual tickets, group tickets or both. For group tickets the buyer enters every guest's full name and email at checkout.</p>
      <TierBuilder v-model="tiers" v-model:mode="mode" :category="d.category" :touched="touched" :limit="venueCap ?? undefined" />
      <ul v-if="touched && tierErrs.length" class="mt-4 rounded-2xl bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in tierErrs" :key="e">{{ e }}</li></ul>
    </section>

    <section v-else key="s3" class="mt-8 space-y-6" aria-labelledby="s3">
      <h2 id="s3" class="font-display text-2xl font-bold">Review and publish</h2>
      <div class="overflow-hidden rounded-[var(--radius-panel)] ring-1 ring-line">
        <img :src="d.image" alt="" class="aspect-[21/8] w-full object-cover" />
        <div class="p-5 sm:p-6">
          <p class="text-sm font-medium text-brand-ink">{{ d.category }} · {{ d.format === 'in-person' ? 'In person' : d.format === 'online' ? 'Online' : 'Hybrid' }}</p>
          <h3 class="mt-1 font-display text-2xl font-extrabold">{{ d.title }}</h3>
          <p class="mt-1 text-mute">{{ when ? fmtDate(when.toISOString(), { weekday: 'long', day: 'numeric', month: 'long' }) : '' }} · {{ d.start }}–{{ d.end }} · {{ d.format === 'online' ? 'Online' : `${d.venue}, ${d.city}` }}</p>
          <p class="mt-3 whitespace-pre-line text-sm text-ink-2">{{ d.description }}</p>
        </div>
      </div>
      <div class="rounded-3xl bg-tint p-5">
        <h3 class="font-display text-lg font-bold">Tickets · {{ people }} people in total</h3>
        <ul class="mt-2 divide-y divide-line text-sm">
          <li v-for="t in tiers" :key="t.uid" class="flex items-center justify-between gap-3 py-2"><span><span class="font-semibold">{{ t.name }}</span> <span class="text-mute">· admits {{ t.groupSize }} · {{ t.capacity }} to sell</span></span><span class="tabular">{{ naira(t.price) }}</span></li>
        </ul>
      </div>
      <div class="flex items-start gap-3 rounded-2xl bg-warn-tint p-4 text-sm text-warn"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Publishing is your decision only. Nothing goes live until you press Publish.</div>
      <label v-if="aiDrafted" class="flex items-start gap-3 text-sm"><input v-model="reviewed" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> I've read and edited the AI-assisted title and description, and they're accurate.</label>
      <ul v-if="errs.length || tierErrs.length" class="rounded-2xl bg-bad-tint p-4 text-sm text-bad" role="alert"><li v-for="e in [...errs, ...tierErrs]" :key="e">{{ e }}</li></ul>
    </section>

    </Transition>

        </div>

        <aside class="hidden xl:block" aria-label="Live preview">
          <div class="sticky top-2 space-y-4">
            <p class="px-1 text-xs font-semibold uppercase tracking-wide text-mute">Live preview</p>
            <div class="overflow-hidden rounded-[22px] bg-grp">
              <div class="relative aspect-[16/10] overflow-hidden bg-tint"><img :src="d.image" alt="" class="h-full w-full object-cover" /><span v-if="d.format !== 'in-person'" class="absolute left-3 top-3 rounded-full bg-night/85 px-2.5 py-1 text-xs font-semibold text-white">{{ d.format === 'online' ? 'Online' : 'Hybrid' }}</span></div>
              <div class="p-5">
                <p class="text-[0.82rem] font-medium text-brand-ink">{{ when ? `${fmtDate(when.toISOString())} · ${d.start}` : 'Pick a date' }}</p>
                <h3 class="mt-1.5 font-display text-xl font-bold leading-tight">{{ d.title || 'Your event title' }}</h3>
                <p class="mt-1 text-sm text-mute">{{ d.format === 'online' ? 'Online' : (d.venue || 'Venue') + (d.city ? ', ' + d.city : '') }}</p>
                <ul v-if="tiers.length" class="mt-3 flex flex-wrap gap-1.5"><li v-for="t in tiers" :key="t.uid" class="rounded-full bg-surface px-2.5 py-1 text-xs font-medium ring-1 ring-line">{{ t.name || 'Tier' }}<span v-if="t.groupSize > 1" class="text-mute"> · {{ t.groupSize }}</span></li></ul>
                <p class="mt-4 font-display text-lg font-bold"><span class="text-xs font-medium text-mute">From </span>{{ fromPrice === null ? '—' : naira(fromPrice) }}</p>
              </div>
            </div>
            <div class="rounded-[22px] bg-grp p-5">
              <p class="font-display text-base font-bold">Before you publish</p>
              <ul class="mt-3 space-y-2 text-sm"><li v-for="c in checklist" :key="c.label" class="flex items-center gap-2.5" :class="c.ok ? '' : 'text-mute'"><Check v-if="c.ok" class="h-4 w-4 text-ok" aria-hidden /><Circle v-else class="h-4 w-4" aria-hidden />{{ c.label }}</li></ul>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <footer v-if="step > 0" class="shrink-0 border-t border-sep bg-paper/90 px-4 py-3 backdrop-blur-xl sm:px-8">
      <div class="mx-auto flex max-w-[88rem] items-center justify-between gap-3">
        <UiAppButton variant="soft" @click="back">Back</UiAppButton>
        <p class="hidden text-sm text-mute sm:block">Step {{ step + 1 }} of {{ steps.length }}: {{ steps[step] }}</p>
        <UiAppButton v-if="step < 3" size="lg" @click="next">Continue</UiAppButton>
        <UiAppButton v-else size="lg" :disabled="!canPublish || publishing" @click="publish">{{ publishing ? 'Publishing…' : 'Publish event' }}</UiAppButton>
      </div>
    </footer>
    <OrgBorisSheet />
    <OrgToaster />
  </div>
</template>
