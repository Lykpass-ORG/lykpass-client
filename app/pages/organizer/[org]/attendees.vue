<script setup lang="ts">
import { Download, ListPlus, Plus, Search, Trash2, X, Info, CircleCheck, ScanLine, ShieldX, TriangleAlert, Ban } from 'lucide-vue-next'
import type { AttendeeRow } from '~/composables/useAttendees'

definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.attendees.title')} · Lykpass` }))
const route = useRoute()
const list = usePublicOrgEvents()
const orders = useOrders()
const org = useOrganizer()
const toast = useToast()
const ready = ref(false)
onMounted(() => setTimeout(() => (ready.value = true), 250))
const slug = ref(list.value[0]?.slug ?? '')
// The list is read from the API after the page opens: pick the first event once it is there, and again if the chosen one goes.
watch(list, (now) => { if (!now.some((e) => e.slug === slug.value)) slug.value = now[0]?.slug ?? '' })
const ev = computed(() => list.value.find((e) => e.slug === slug.value))
const tab = ref<'all' | 'ticket' | 'guestlist'>(route.query.tab === 'guestlist' ? 'guestlist' : 'all')
const q = ref('')
const tier = ref('all')
const status = ref<'all' | 'in' | 'out'>('all')

const eventOptions = computed(() => list.value.map((e) => ({ value: e.slug, label: e.title, hint: [fmtDate(e.startsAt, undefined, e.timezone), placeLabel(e)].filter(Boolean).join(' · ') })))
const tierOptions = computed(() => [{ value: 'all', label: t('org.attendees.allTiers') }, ...(ev.value?.tiers.map((x) => ({ value: x.id, label: x.name, hint: x.groupSize > 1 ? t('org.attendees.admits', { n: x.groupSize }) : undefined })) ?? []), { value: 'guestlist', label: t('org.attendees.guestList') }])
const statusOptions = computed(() => [{ value: 'all', label: t('org.attendees.anyStatus') }, { value: 'in', label: t('org.attendees.checkedIn') }, { value: 'out', label: t('org.attendees.notCheckedIn') }])
watch(slug, () => { tier.value = 'all'; q.value = '' })

const all = computed(() => (ev.value ? attendeeRowsFor(ev.value, orders.value, org.value.guests) : []))
const rows = computed(() => {
  const s = q.value.trim().toLowerCase()
  return all.value.filter((r) => {
    if (tab.value === 'ticket' && r.source === 'guestlist') return false
    if (tab.value === 'guestlist' && r.source !== 'guestlist') return false
    if (tier.value !== 'all' && r.tierId !== tier.value) return false
    const inn = !!org.value.checkins[r.code]
    if (status.value === 'in' && !inn) return false
    if (status.value === 'out' && inn) return false
    return !s || r.name.toLowerCase().includes(s) || r.email.toLowerCase().includes(s) || r.code.toLowerCase().includes(s)
  })
})
const parties = computed(() => {
  const m = new Map<string, AttendeeRow[]>()
  for (const r of rows.value) m.set(r.party, [...(m.get(r.party) ?? []), r])
  const groups = [...m.values()].filter((p) => p.length > 1)
  const singles = [...m.values()].filter((p) => p.length === 1).flat()
  return { groups, singles }
})
const stats = computed(() => ({ people: all.value.length, inn: all.value.filter((r) => org.value.checkins[r.code]).length, guests: all.value.filter((r) => r.source === 'guestlist').length }))
const toggle = (code: string) => { if (org.value.checkins[code]) delete org.value.checkins[code]; else org.value.checkins[code] = Date.now() }

const csv = () => {
  const head = (['name', 'email', 'tier', 'party', 'source', 'bookedBy', 'code', 'checkedIn'] as const).map((k) => t(`org.attendees.csv.${k}`))
  const body = rows.value.map((r) => [r.name, r.email, r.tierName, r.partyLabel, r.source === 'guestlist' ? t('org.attendees.guestList') : r.source === 'sample' ? t('org.attendees.sample') : t('org.attendees.csv.ticket'), r.bookedBy ?? '', r.code, org.value.checkins[r.code] ? t('org.attendees.csv.yes') : t('org.attendees.csv.no')])
  // Cells starting with = + - @ are prefixed so a spreadsheet can't run them as formulas.
  const safe = (c: unknown) => { const v = String(c); return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v }
  const text = [head, ...body].map((r) => r.map((c) => `"${safe(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  a.download = `${slug.value}-attendees.csv`; a.click(); URL.revokeObjectURL(a.href)
}

/* Guest list */
const dlg = ref(false)
const mode = ref<'one' | 'paste'>('one')
const draft = reactive<{ name: string; email: string; note: string }[]>([{ name: '', email: '', note: '' }])
const pasted = ref('')
const touched = ref(false)
const notify = ref(true)
const note = ref('')
const openDlg = () => { dlg.value = true; touched.value = false; mode.value = 'one'; draft.splice(0, draft.length, { name: '', email: '', note: '' }); pasted.value = '' }
const parsedPaste = computed(() => pasted.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [name = '', email = '', ...note] = l.split(/[,\t;]/).map((x) => x.trim()); return { name, email, note: note.join(', ') } }))
const incoming = computed(() => (mode.value === 'one' ? draft.filter((d) => d.name || d.email) : parsedPaste.value))
const existing = computed(() => new Set(all.value.map((r) => r.email.toLowerCase())))
const rowErr = (r: { name: string; email: string }, i: number, list: { email: string }[]) => {
  if (r.name.trim().split(/\s+/).filter(Boolean).length < 2) return t('org.attendees.err.name')
  if (!/^\S+@\S+\.\S+$/.test(r.email.trim())) return t('org.attendees.err.email')
  const e = r.email.trim().toLowerCase()
  if (existing.value.has(e)) return t('org.attendees.err.exists')
  if (list.findIndex((x) => x.email.trim().toLowerCase() === e) !== i) return t('org.attendees.err.twice')
  return ''
}
const errs = computed(() => incoming.value.map((r, i, l) => rowErr(r, i, l)))
const valid = computed(() => incoming.value.length > 0 && errs.value.every((e) => !e))
const addGuests = () => {
  touched.value = true
  if (!valid.value || !ev.value) return
  for (const r of incoming.value) org.value.guests.push({ id: `g${Date.now()}${Math.random().toString(36).slice(2, 6)}`, slug: ev.value.slug, name: r.name.trim(), email: r.email.trim(), note: r.note.trim(), code: `GL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, addedAt: new Date().toISOString() })
  const added = incoming.value.length
  note.value = notify.value ? t('org.attendees.addedNotify', { n: added }, added) : t('org.attendees.added', { n: added }, added)
  setTimeout(() => (note.value = ''), 5000)
  dlg.value = false
  tab.value = 'guestlist'
  tier.value = 'all'; status.value = 'all'; q.value = ''
}
const removeGuest = (code: string) => {
  const g = org.value.guests.find((x) => x.code === code)
  if (!g) return
  org.value.guests = org.value.guests.filter((x) => x.code !== code)
  delete org.value.checkins[code]
  toast.push(t('org.attendees.removed', { name: g.name }), { action: { label: t('org.toast.undo'), run: () => { if (!org.value.guests.some((x) => x.code === g.code)) org.value.guests.push(g) } } })
}
const { role } = useOrgRole()
const canManage = computed(() => role.value !== 'door')

/* Check-in: type or scan a code. Every way a scan can go wrong has its own answer. */
const scanOpen = ref(false)
const scanText = ref('')
const scanned = ref<{ kind: 'ok' | 'already' | 'denied' | 'wrong' | 'missing' | 'closed'; title: string; text: string; code: string }[]>([])
const allRows = computed(() => list.value.flatMap((e) => attendeeRowsFor(e, orders.value, org.value.guests).map((r) => ({ e, r }))))
const scan = () => {
  const code = scanText.value.trim().toUpperCase()
  if (!code) return
  scanText.value = ''
  const push = (kind: (typeof scanned.value)[number]['kind'], title: string, text: string) => scanned.value.unshift({ kind, title, text, code })
  const hit = allRows.value.find((x) => x.r.code.toUpperCase() === code)
  if (!hit) return push('missing', t('org.scan.missing.title'), t('org.scan.missing.text', { code }))
  if (hit.e.slug !== slug.value) return push('wrong', t('org.scan.wrong.title'), t('org.scan.wrong.text', { title: hit.e.title, current: ev.value?.title ?? '' }))
  if (over.value) return push('closed', t('org.scan.closed.title'), t('org.scan.closed.text'))
  if (hit.r.status !== 'valid') return push('denied', t('org.scan.denied.title'), hit.r.status === 'refunded' ? t('org.scan.denied.refunded', { name: hit.r.name }) : t('org.scan.denied.pending', { name: hit.r.name }))
  const at = org.value.checkins[hit.r.code]
  if (at) return push('already', t('org.scan.already.title'), t('org.scan.already.text', { name: hit.r.name, time: fmtTime(new Date(at).toISOString()) }))
  org.value.checkins[hit.r.code] = Date.now()
  const party = all.value.filter((r) => r.party === hit.r.party)
  const inn = party.filter((r) => org.value.checkins[r.code]).length
  const age = /(\d+)\+/.exec(ev.value?.ageGuidance ?? '')
  push('ok', t('org.scan.ok.title', { name: hit.r.name }), `${hit.r.tierName}${party.length > 1 ? ` · ${t('org.scan.ok.party', { inn, total: party.length })}` : ''}.${age ? ` ${t('org.scan.ok.age', { age: age[0] })}` : ''}`)
}
const over = computed(() => !!ev.value && (['ended', 'cancelled'].includes(ev.value.status) || new Date(ev.value.endsAt) < new Date()))
const inputCls = 'w-full min-w-0 rounded-card border border-line bg-paper px-3.5 py-2.5 text-base field-draw focus:outline-none sm:text-sm'
const tabs = computed(() => [['all', t('org.attendees.tabs.all')], ['ticket', t('org.attendees.tabs.ticket')], ['guestlist', t('org.attendees.guestList')]] as const)
</script>

<template>
  <div class="space-y-6">
    <header class="dash-in flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0"><h1 class="font-display text-4xl font-semibold">{{ t('org.attendees.title') }}</h1><p class="mt-1 text-mute">{{ t('org.attendees.intro') }}</p></div>
      <div class="flex w-full flex-wrap gap-2 sm:w-auto"><UiAppButton variant="night" class="max-sm:w-full" @click="scanOpen = true; scanned = []"><ScanLine class="h-4 w-4" aria-hidden /> {{ t('org.scan.checkIn') }}</UiAppButton><UiAppButton v-if="canManage" variant="outline" class="max-sm:flex-1 max-sm:whitespace-normal" :disabled="!rows.length" @click="csv"><Download class="h-4 w-4" aria-hidden /> {{ t('org.attendees.export') }}</UiAppButton><UiAppButton v-if="canManage" class="max-sm:flex-1 max-sm:whitespace-normal" :disabled="over" @click="openDlg"><ListPlus class="h-4 w-4" aria-hidden /> {{ t('org.palette.addGuest') }}</UiAppButton></div>
    </header>

    <p v-if="note" class="flex items-start gap-3 rounded-card bg-ok-tint p-4 text-sm text-ok" role="status"><CircleCheck class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ note }}</p>

    <p v-if="over" class="flex items-start gap-3 rounded-card bg-warn-tint p-4 text-sm text-warn" role="status"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ ev?.status === 'cancelled' ? t('org.attendees.overCancelled') : t('org.attendees.overEnded') }}</p>
    <div v-if="!ready" class="space-y-3" aria-busy="true" :aria-label="t('org.attendees.loading')"><div class="skel h-12 rounded-card" /><div class="skel h-32 rounded-panel" /><div class="skel h-32 rounded-panel" /></div>
    <template v-else>
    <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div><label for="evp" class="mb-1.5 block text-sm font-medium">{{ t('org.attendees.event') }}</label><UiAppSelect id="evp" v-model="slug" :options="eventOptions" :label="t('org.attendees.event')" /></div>
      <dl class="grid grid-cols-3 gap-2 text-center">
        <div class="min-w-0 rounded-card bg-grp px-1.5 py-2.5 sm:px-4"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('org.attendees.stats.people') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(stats.people) }}</dd></div>
        <div class="min-w-0 rounded-card bg-grp px-1.5 py-2.5 sm:px-4"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('org.attendees.checkedIn') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(stats.inn) }}</dd></div>
        <div class="min-w-0 rounded-card bg-grp px-1.5 py-2.5 sm:px-4"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('org.attendees.guestList') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(stats.guests) }}</dd></div>
      </dl>
    </div>

    <div class="rounded-card bg-surface ring-1 ring-sep p-3 sm:p-4">
      <div class="flex flex-col gap-3 2xl:flex-row 2xl:items-center">
        <div role="tablist" :aria-label="t('org.attendees.show')" class="flex shrink-0 rounded-card bg-tint p-1 sm:inline-flex sm:self-start 2xl:self-auto">
          <button v-for="[k, l] in tabs" :id="`tab-${k}`" :key="k" type="button" role="tab" :aria-selected="tab === k" class="min-w-0 flex-1 rounded-ctl px-2 py-2 text-[0.8rem] font-semibold leading-tight [overflow-wrap:anywhere] max-sm:min-h-10 sm:flex-none sm:px-4 sm:text-sm transition-[color,background-color,border-color,opacity,transform]" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ l }}</button>
        </div>
        <div class="relative min-w-0 flex-1">
          <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
          <label for="att-q" class="sr-only">{{ t('org.attendees.search') }}</label>
          <input id="att-q" v-model="q" type="search" autocomplete="off" autocapitalize="off" enterkeyhint="search" :placeholder="t('org.attendees.searchPlaceholder')" class="field-bare w-full rounded-card bg-tint py-3 pl-10 pr-11 text-base sm:pr-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden" />
          <button v-if="q" type="button" class="absolute right-0.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full hover:bg-tint-2 active:bg-tint-2 sm:right-2 sm:h-7 sm:w-7" :aria-label="t('org.attendees.clearSearch')" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
        </div>
        <div class="grid gap-2 min-[380px]:grid-cols-2 2xl:w-[22rem]"><UiAppSelect v-model="tier" :options="tierOptions" :label="t('org.attendees.tier')" size="sm" /><UiAppSelect v-model="status" :options="statusOptions" :label="t('org.attendees.status')" size="sm" /></div>
      </div>
      <p class="mt-3 flex items-start gap-2 px-1 text-xs text-mute"><Info class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {{ t('org.attendees.sampleNote') }}</p>
    </div>

    <p class="px-1 text-sm text-mute" aria-live="polite">{{ q || tier !== 'all' || status !== 'all' ? t('org.attendees.countMatch', { n: fmtNumber(rows.length) }, rows.length) : t('org.count.people', { n: fmtNumber(rows.length) }, rows.length) }}</p>

    <div v-if="!rows.length" class="border-t border-sep py-12 text-center">
      <BrandBoris :size="64" class="mx-auto" />
      <p class="mt-3 font-display text-xl font-semibold">{{ tab === 'guestlist' && !stats.guests ? t('org.attendees.emptyGuests') : t('org.attendees.noMatch') }}</p>
      <p class="mx-auto mt-1 max-w-sm text-sm text-mute">{{ tab === 'guestlist' && !stats.guests ? t('org.attendees.emptyGuestsText') : t('org.attendees.noMatchText') }}</p>
      <UiAppButton v-if="tab === 'guestlist' && !stats.guests" class="mt-5" @click="openDlg">{{ t('org.palette.addGuest') }}</UiAppButton>
    </div>

    <div v-else class="space-y-4">
      <section v-for="(g, i) in parties.groups" :key="g[0]!.party" class="dash-in overflow-hidden rounded-card bg-surface ring-1 ring-sep" :style="{ '--d': `${i * 40}ms` }">
        <div class="flex flex-wrap items-center justify-between gap-2 bg-tint/70 px-4 py-3 text-sm sm:px-5"><p class="min-w-0 font-semibold [overflow-wrap:anywhere]">{{ g[0]!.partyLabel }} <span class="font-normal text-mute">· {{ t('org.count.people', { n: g.length }, g.length) }} · {{ t('org.attendees.bookedBy', { name: g[0]!.bookedBy }) }}</span></p><span v-if="g[0]!.source === 'sample'" class="rounded-tag bg-grp px-2 py-0.5 text-xs text-mute">{{ t('org.attendees.sample') }}</span></div>
        <ul class="divide-y divide-line"><li v-for="r in g" :key="r.code"><OrgAttendeeRow :r="r" :checked="!!org.checkins[r.code]" :locked="over" @toggle="toggle(r.code)" @remove="removeGuest(r.code)" /></li></ul>
      </section>
      <section v-if="parties.singles.length" class="dash-in overflow-hidden rounded-card bg-surface ring-1 ring-sep">
        <div class="bg-tint/70 px-4 py-3 text-sm font-semibold sm:px-5">{{ t('org.attendees.singles') }}</div>
        <ul class="divide-y divide-line"><li v-for="r in parties.singles" :key="r.code"><OrgAttendeeRow :r="r" :checked="!!org.checkins[r.code]" :locked="over" @toggle="toggle(r.code)" @remove="removeGuest(r.code)" /></li></ul>
      </section>
    </div>

    </template>

    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="scanOpen" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-labelledby="sc-h">
          <div class="absolute inset-0 bg-night/45" aria-hidden="true" @click="scanOpen = false" />
          <div class="sheet-panel absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:max-h-[92vh] sm:w-[30rem] sm:rounded-panel sm:p-6">
            <div class="flex items-start justify-between gap-3"><div class="min-w-0"><h2 id="sc-h" class="font-display text-2xl font-semibold">{{ t('org.scan.checkIn') }}</h2><p class="mt-1 text-sm text-mute">{{ t('org.scan.intro', { title: ev?.title ?? '' }) }}</p></div><button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2 active:bg-tint-2 sm:h-9 sm:w-9" :aria-label="t('common.close')" @click="scanOpen = false"><X class="h-4 w-4" aria-hidden /></button></div>
            <form class="mt-4 flex gap-2" @submit.prevent="scan"><label for="sc-in" class="sr-only">{{ t('org.scan.code') }}</label><input id="sc-in" v-model="scanText" data-autofocus autocomplete="off" autocapitalize="characters" autocorrect="off" :spellcheck="false" enterkeyhint="go" :class="[inputCls, 'font-mono uppercase']" :placeholder="t('org.scan.placeholder')" /><UiAppButton type="submit">{{ t('org.scan.checkIn') }}</UiAppButton></form>
            <ul class="mt-4 space-y-2" aria-live="polite">
              <li v-for="(r, i) in scanned.slice(0, 6)" :key="i + r.code" class="flex items-start gap-3 rounded-card p-3.5 text-sm" :class="r.kind === 'ok' ? 'bg-ok-tint text-ok' : r.kind === 'already' ? 'bg-warn-tint text-warn' : 'bg-bad-tint text-bad'">
                <component :is="r.kind === 'ok' ? CircleCheck : r.kind === 'already' ? TriangleAlert : r.kind === 'denied' || r.kind === 'closed' ? Ban : ShieldX" class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span><span class="block font-semibold">{{ r.title }}</span><span class="block">{{ r.text }}</span></span>
              </li>
            </ul>
            <p v-if="!scanned.length" class="mt-4 rounded-card bg-grp p-4 text-sm text-mute">{{ t('org.scan.tip') }}</p>
          </div>
        </div>
      </Transition>
      <Transition name="sheet">
        <div v-if="dlg" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-labelledby="gl-h">
          <div class="absolute inset-0 bg-night/45" aria-hidden="true" @click="dlg = false" />
          <div class="sheet-panel absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:max-h-[92vh] sm:w-[30rem] sm:rounded-panel sm:p-6">
            <div class="flex items-start justify-between gap-3"><div class="min-w-0"><h2 id="gl-h" class="font-display text-2xl font-semibold">{{ t('org.palette.addGuest') }}</h2><p class="mt-1 text-sm text-mute">{{ t('org.guests.intro', { title: ev?.title ?? '' }) }}</p></div><button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2 active:bg-tint-2 sm:h-9 sm:w-9" :aria-label="t('common.close')" @click="dlg = false"><X class="h-4 w-4" aria-hidden /></button></div>
            <div role="tablist" class="mt-4 flex rounded-card bg-tint p-1 sm:inline-flex"><button v-for="[k, l] in [['one', t('org.guests.oneByOne')], ['paste', t('org.guests.paste')]] as const" :key="k" type="button" role="tab" :aria-selected="mode === k" class="rounded-ctl px-4 py-2 text-sm font-semibold transition-[color,background-color,border-color,opacity,transform] max-sm:min-h-10 max-sm:min-w-0 max-sm:flex-1 max-sm:px-2" :class="mode === k ? 'bg-surface shadow-soft' : 'text-mute'" @click="mode = k">{{ l }}</button></div>

            <div v-if="mode === 'one'" class="mt-4 space-y-4">
              <div v-for="(d, i) in draft" :key="i" class="rounded-card bg-tint/60 p-3">
                <div class="grid gap-2 sm:grid-cols-2">
                  <div><label :for="`gn${i}`" class="sr-only">{{ t('org.guests.fullName') }}</label><input :id="`gn${i}`" v-model="d.name" :class="inputCls" :placeholder="t('org.guests.fullName')" autocomplete="off" autocapitalize="words" enterkeyhint="next" /></div>
                  <div><label :for="`ge${i}`" class="sr-only">{{ t('org.guests.email') }}</label><input :id="`ge${i}`" v-model="d.email" type="email" inputmode="email" autocapitalize="off" enterkeyhint="next" :class="inputCls" :placeholder="t('org.guests.email')" autocomplete="off" /></div>
                </div>
                <div class="mt-2 flex items-center gap-2"><label :for="`gt${i}`" class="sr-only">{{ t('org.guests.note') }}</label><input :id="`gt${i}`" v-model="d.note" :class="inputCls" :placeholder="t('org.guests.notePlaceholder')" /><button v-if="draft.length > 1" type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-bad-tint hover:text-bad active:bg-bad-tint" :aria-label="t('org.guests.removeRow')" @click="draft.splice(i, 1)"><Trash2 class="h-4 w-4" aria-hidden /></button></div>
                <p v-if="touched && incoming.length && errs[incoming.indexOf(d)]" class="mt-1.5 text-xs text-bad">{{ errs[incoming.indexOf(d)] }}</p>
              </div>
              <button type="button" class="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="draft.push({ name: '', email: '', note: '' })"><Plus class="h-4 w-4" aria-hidden /> {{ t('org.guests.addAnother') }}</button>
            </div>
            <div v-else class="mt-4">
              <label for="paste" class="text-sm font-medium">{{ t('org.guests.pasteLabel') }}</label>
              <textarea id="paste" v-model="pasted" rows="7" autocapitalize="off" autocorrect="off" :spellcheck="false" :class="[inputCls, 'mt-1.5 font-mono']" :placeholder="t('org.guests.pastePlaceholder')" />
              <ul v-if="touched && incoming.length" class="mt-2 space-y-1 text-xs text-bad"><li v-for="(r, i) in incoming" v-show="errs[i]" :key="i">{{ t('org.guests.lineErr', { line: i + 1, name: r.name || t('org.guests.noName'), err: errs[i] }) }}</li></ul>
              <p v-else-if="incoming.length" class="mt-2 text-xs text-mute">{{ t('org.guests.found', { n: incoming.length }, incoming.length) }}</p>
            </div>
            <label class="mt-3 flex items-start gap-3 py-2 text-sm"><input v-model="notify" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" /> {{ t('org.guests.notify') }}</label>
            <p v-if="touched && !incoming.length" class="mt-2 text-sm text-bad">{{ t('org.guests.atLeastOne') }}</p>
            <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = false">{{ t('common.cancel') }}</UiAppButton><UiAppButton block @click="addGuests">{{ incoming.length ? t('org.guests.addN', { n: incoming.length }, incoming.length) : t('org.guests.addNone') }}</UiAppButton></div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
