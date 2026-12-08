<script setup lang="ts">
import { Download, ListPlus, Plus, Search, Trash2, X, Info, CircleCheck, ScanLine, ShieldX, TriangleAlert, Ban } from 'lucide-vue-next'
import type { AttendeeRow } from '~/composables/useAttendees'

definePageMeta({ layout: 'organizer' })
useHead({ title: 'Attendees · Lykpass' })
const route = useRoute()
const list = useOrgEvents()
const orders = useOrders()
const org = useOrganizer()
const toast = useToast()
const ready = ref(false)
onMounted(() => setTimeout(() => (ready.value = true), 250))
const slug = ref(list.value[0]?.slug ?? '')
const ev = computed(() => list.value.find((e) => e.slug === slug.value))
const tab = ref<'all' | 'ticket' | 'guestlist'>(route.query.tab === 'guestlist' ? 'guestlist' : 'all')
const q = ref('')
const tier = ref('all')
const status = ref<'all' | 'in' | 'out'>('all')

const eventOptions = computed(() => list.value.map((e) => ({ value: e.slug, label: e.title, hint: `${fmtDate(e.startsAt)} · ${e.city}` })))
const tierOptions = computed(() => [{ value: 'all', label: 'All tiers' }, ...(ev.value?.tiers.map((t) => ({ value: t.id, label: t.name, hint: t.groupSize > 1 ? `Admits ${t.groupSize}` : undefined })) ?? []), { value: 'guestlist', label: 'Guest list' }])
const statusOptions = [{ value: 'all', label: 'Any status' }, { value: 'in', label: 'Checked in' }, { value: 'out', label: 'Not checked in' }]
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
  const head = ['Name', 'Email', 'Tier', 'Party', 'Source', 'Booked by', 'Code', 'Checked in']
  const body = rows.value.map((r) => [r.name, r.email, r.tierName, r.partyLabel, r.source === 'guestlist' ? 'Guest list' : r.source === 'sample' ? 'Sample' : 'Ticket', r.bookedBy ?? '', r.code, org.value.checkins[r.code] ? 'yes' : 'no'])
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
  if (r.name.trim().split(/\s+/).filter(Boolean).length < 2) return 'Enter first and last name'
  if (!/^\S+@\S+\.\S+$/.test(r.email.trim())) return 'Enter a valid email'
  const e = r.email.trim().toLowerCase()
  if (existing.value.has(e)) return 'Already on this event'
  if (list.findIndex((x) => x.email.trim().toLowerCase() === e) !== i) return 'Listed twice'
  return ''
}
const errs = computed(() => incoming.value.map((r, i, l) => rowErr(r, i, l)))
const valid = computed(() => incoming.value.length > 0 && errs.value.every((e) => !e))
const addGuests = () => {
  touched.value = true
  if (!valid.value || !ev.value) return
  for (const r of incoming.value) org.value.guests.push({ id: `g${Date.now()}${Math.random().toString(36).slice(2, 6)}`, slug: ev.value.slug, name: r.name.trim(), email: r.email.trim(), note: r.note.trim(), code: `GL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, addedAt: new Date().toISOString() })
  note.value = `${incoming.value.length} added to the guest list${notify.value ? '. Each gets their own ticket by email (simulated in this prototype)' : ''}.`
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
  toast.push(`${g.name} removed from the guest list`, { action: { label: 'Undo', run: () => { if (!org.value.guests.some((x) => x.code === g.code)) org.value.guests.push(g) } } })
}
const role = computed(() => org.value.role)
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
  if (!hit) return push('missing', 'No ticket found', `Nothing matches ${code}. Check the code, or search by name.`)
  if (hit.e.slug !== slug.value) return push('wrong', 'Wrong event', `This ticket is for ${hit.e.title}, not ${ev.value?.title}.`)
  if (over.value) return push('closed', 'Check-in is closed', 'This event has ended or was cancelled.')
  if (hit.r.status !== 'valid') return push('denied', 'Ticket not valid', `${hit.r.name}'s order is ${hit.r.status === 'refunded' ? 'refunded' : 'awaiting a refund decision'}. Don't admit on this ticket.`)
  const at = org.value.checkins[hit.r.code]
  if (at) return push('already', 'Already checked in', `${hit.r.name} was checked in at ${fmtTime(new Date(at).toISOString())}. Possible shared or duplicated ticket.`)
  org.value.checkins[hit.r.code] = Date.now()
  const party = all.value.filter((r) => r.party === hit.r.party)
  const inn = party.filter((r) => org.value.checkins[r.code]).length
  const age = /(\d+)\+/.exec(ev.value?.ageGuidance ?? '')
  push('ok', `${hit.r.name} checked in`, `${hit.r.tierName}${party.length > 1 ? ` · ${inn} of ${party.length} in this party are in` : ''}.${age ? ` ${age[0]} event: check ID.` : ''}`)
}
const over = computed(() => !!ev.value && (['ended', 'cancelled'].includes(ev.value.status) || new Date(ev.value.endsAt) < new Date()))
const inputCls = 'w-full rounded-[14px] border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none'
const tabs = [['all', 'Everyone'], ['ticket', 'Ticket holders'], ['guestlist', 'Guest list']] as const
</script>

<template>
  <div class="space-y-6">
    <header class="dash-in flex flex-wrap items-end justify-between gap-4">
      <div><h1 class="font-display text-4xl font-extrabold tracking-tight">Attendees</h1><p class="mt-1 text-mute">Everyone coming, group tickets together. Search, filter by tier and build a guest list.</p></div>
      <div class="flex flex-wrap gap-2"><UiAppButton variant="night" @click="scanOpen = true; scanned = []"><ScanLine class="h-4 w-4" aria-hidden /> Check in</UiAppButton><UiAppButton v-if="canManage" variant="outline" :disabled="!rows.length" @click="csv"><Download class="h-4 w-4" aria-hidden /> Export</UiAppButton><UiAppButton v-if="canManage" :disabled="over" @click="openDlg"><ListPlus class="h-4 w-4" aria-hidden /> Add to guest list</UiAppButton></div>
    </header>

    <p v-if="note" class="flex items-start gap-3 rounded-[18px] bg-ok-tint p-4 text-sm text-ok" role="status"><CircleCheck class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ note }}</p>

    <p v-if="over" class="flex items-start gap-3 rounded-[18px] bg-warn-tint p-4 text-sm text-warn" role="status"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> This event {{ ev?.status === 'cancelled' ? 'was cancelled' : 'has ended' }}. Check-in is closed and the guest list is read-only.</p>
    <div v-if="!ready" class="space-y-3" aria-busy="true" aria-label="Loading attendees"><div class="skel h-12 rounded-2xl" /><div class="skel h-32 rounded-[22px]" /><div class="skel h-32 rounded-[22px]" /></div>
    <template v-else>
    <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div><label for="evp" class="mb-1.5 block text-sm font-semibold">Event</label><UiAppSelect id="evp" v-model="slug" :options="eventOptions" label="Event" /></div>
      <dl class="grid grid-cols-3 gap-2 text-center">
        <div class="rounded-[18px] bg-grp px-4 py-2.5"><dt class="text-xs text-mute">People</dt><dd class="tabular font-display text-xl font-bold">{{ stats.people }}</dd></div>
        <div class="rounded-[18px] bg-grp px-4 py-2.5"><dt class="text-xs text-mute">Checked in</dt><dd class="tabular font-display text-xl font-bold">{{ stats.inn }}</dd></div>
        <div class="rounded-[18px] bg-grp px-4 py-2.5"><dt class="text-xs text-mute">Guest list</dt><dd class="tabular font-display text-xl font-bold">{{ stats.guests }}</dd></div>
      </dl>
    </div>

    <div class="rounded-[24px] bg-grp p-3 sm:p-4">
      <div class="flex flex-col gap-3 2xl:flex-row 2xl:items-center">
        <div role="tablist" aria-label="Show" class="inline-flex shrink-0 rounded-full bg-tint p-1">
          <button v-for="[k, l] in tabs" :id="`tab-${k}`" :key="k" type="button" role="tab" :aria-selected="tab === k" class="rounded-full px-4 py-2 text-sm font-semibold transition-all" :class="tab === k ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink'" @click="tab = k">{{ l }}</button>
        </div>
        <div class="relative min-w-0 flex-1">
          <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
          <label for="att-q" class="sr-only">Search attendees</label>
          <input id="att-q" v-model="q" type="search" autocomplete="off" placeholder="Search name, email or code" class="field-bare w-full rounded-[14px] bg-tint py-3 pl-10 pr-10 text-sm" />
          <button v-if="q" type="button" class="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full hover:bg-tint-2" aria-label="Clear search" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
        </div>
        <div class="grid grid-cols-2 gap-2 2xl:w-[22rem]"><UiAppSelect v-model="tier" :options="tierOptions" label="Tier" size="sm" /><UiAppSelect v-model="status" :options="statusOptions" label="Status" size="sm" /></div>
      </div>
      <p class="mt-3 flex items-start gap-2 px-1 text-xs text-mute"><Info class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> Rows marked Sample are made-up attendees so you can try search and filters. Tickets bought on this device and guest list entries are real in the prototype.</p>
    </div>

    <p class="px-1 text-sm text-mute" aria-live="polite">{{ rows.length }} {{ rows.length === 1 ? 'person' : 'people' }}<template v-if="q || tier !== 'all' || status !== 'all'"> match your filters</template></p>

    <div v-if="!rows.length" class="rounded-[24px] bg-grp p-12 text-center">
      <BrandBoris :size="64" class="mx-auto" />
      <p class="mt-3 font-display text-xl font-bold">{{ tab === 'guestlist' && !stats.guests ? 'No guest list yet' : 'Nobody matches' }}</p>
      <p class="mx-auto mt-1 max-w-sm text-sm text-mute">{{ tab === 'guestlist' && !stats.guests ? 'Add people who get in free. Each gets their own ticket code.' : 'Try a different name, tier or status.' }}</p>
      <UiAppButton v-if="tab === 'guestlist' && !stats.guests" class="mt-5" @click="openDlg">Add to guest list</UiAppButton>
    </div>

    <div v-else class="space-y-4">
      <section v-for="(g, i) in parties.groups" :key="g[0]!.party" class="dash-in overflow-hidden rounded-[22px] bg-grp" :style="{ '--d': `${i * 40}ms` }">
        <div class="flex flex-wrap items-center justify-between gap-2 bg-tint/70 px-5 py-3 text-sm"><p class="font-semibold">{{ g[0]!.partyLabel }} <span class="font-normal text-mute">· {{ g.length }} people · booked by {{ g[0]!.bookedBy }}</span></p><span v-if="g[0]!.source === 'sample'" class="rounded-full bg-grp px-2 py-0.5 text-xs text-mute">Sample</span></div>
        <ul class="divide-y divide-line"><li v-for="r in g" :key="r.code"><OrgAttendeeRow :r="r" :checked="!!org.checkins[r.code]" :locked="over" @toggle="toggle(r.code)" @remove="removeGuest(r.code)" /></li></ul>
      </section>
      <section v-if="parties.singles.length" class="dash-in overflow-hidden rounded-[22px] bg-grp">
        <div class="bg-tint/70 px-5 py-3 text-sm font-semibold">Individual tickets and guest list</div>
        <ul class="divide-y divide-line"><li v-for="r in parties.singles" :key="r.code"><OrgAttendeeRow :r="r" :checked="!!org.checkins[r.code]" :locked="over" @toggle="toggle(r.code)" @remove="removeGuest(r.code)" /></li></ul>
      </section>
    </div>

    </template>

    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="scanOpen" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-labelledby="sc-h">
          <div class="absolute inset-0 bg-night/45" aria-hidden="true" @click="scanOpen = false" />
          <div class="sheet-panel absolute inset-x-0 bottom-0 max-h-[92vh] overflow-y-auto rounded-t-[28px] bg-surface p-5 shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:w-[30rem] sm:rounded-[28px] sm:p-6">
            <div class="flex items-start justify-between gap-3"><div><h2 id="sc-h" class="font-display text-2xl font-bold">Check in</h2><p class="mt-1 text-sm text-mute">{{ ev?.title }}. Scan or type a ticket code and press Enter.</p></div><button type="button" class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2" aria-label="Close" @click="scanOpen = false"><X class="h-4 w-4" aria-hidden /></button></div>
            <form class="mt-4 flex gap-2" @submit.prevent="scan"><label for="sc-in" class="sr-only">Ticket code</label><input id="sc-in" v-model="scanText" data-autofocus autocomplete="off" autocapitalize="characters" :class="[inputCls, 'font-mono uppercase']" placeholder="e.g. SMP-ROO-001" /><UiAppButton type="submit">Check in</UiAppButton></form>
            <ul class="mt-4 space-y-2" aria-live="polite">
              <li v-for="(r, i) in scanned.slice(0, 6)" :key="i + r.code" class="flex items-start gap-3 rounded-2xl p-3.5 text-sm" :class="r.kind === 'ok' ? 'bg-ok-tint text-ok' : r.kind === 'already' ? 'bg-warn-tint text-warn' : 'bg-bad-tint text-bad'">
                <component :is="r.kind === 'ok' ? CircleCheck : r.kind === 'already' ? TriangleAlert : r.kind === 'denied' || r.kind === 'closed' ? Ban : ShieldX" class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span><span class="block font-semibold">{{ r.title }}</span><span class="block">{{ r.text }}</span></span>
              </li>
            </ul>
            <p v-if="!scanned.length" class="mt-4 rounded-2xl bg-grp p-4 text-sm text-mute">Tip: try a code from the list below, then the same one again to see the duplicate warning.</p>
          </div>
        </div>
      </Transition>
      <Transition name="sheet">
        <div v-if="dlg" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-labelledby="gl-h">
          <div class="absolute inset-0 bg-night/45" aria-hidden="true" @click="dlg = false" />
          <div class="sheet-panel absolute inset-x-0 bottom-0 max-h-[92vh] overflow-y-auto rounded-t-[28px] bg-surface p-5 shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:w-[30rem] sm:rounded-[28px] sm:p-6">
            <div class="flex items-start justify-between gap-3"><div><h2 id="gl-h" class="font-display text-2xl font-bold">Add to guest list</h2><p class="mt-1 text-sm text-mute">{{ ev?.title }}. Guests get in free and each gets their own ticket.</p></div><button type="button" class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2" aria-label="Close" @click="dlg = false"><X class="h-4 w-4" aria-hidden /></button></div>
            <div role="tablist" class="mt-4 inline-flex rounded-full bg-tint p-1"><button v-for="[k, l] in [['one', 'One by one'], ['paste', 'Paste a list']] as const" :key="k" type="button" role="tab" :aria-selected="mode === k" class="rounded-full px-4 py-2 text-sm font-semibold transition-all" :class="mode === k ? 'bg-surface shadow-soft' : 'text-mute'" @click="mode = k">{{ l }}</button></div>

            <div v-if="mode === 'one'" class="mt-4 space-y-4">
              <div v-for="(d, i) in draft" :key="i" class="rounded-[18px] bg-tint/60 p-3">
                <div class="grid gap-2 sm:grid-cols-2">
                  <div><label :for="`gn${i}`" class="sr-only">Full name</label><input :id="`gn${i}`" v-model="d.name" :class="inputCls" placeholder="Full name" autocomplete="off" /></div>
                  <div><label :for="`ge${i}`" class="sr-only">Email</label><input :id="`ge${i}`" v-model="d.email" type="email" :class="inputCls" placeholder="Email" autocomplete="off" /></div>
                </div>
                <div class="mt-2 flex items-center gap-2"><label :for="`gt${i}`" class="sr-only">Note</label><input :id="`gt${i}`" v-model="d.note" :class="inputCls" placeholder="Note, e.g. press, sponsor, artist plus-one" /><button v-if="draft.length > 1" type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-bad-tint hover:text-bad" aria-label="Remove this guest" @click="draft.splice(i, 1)"><Trash2 class="h-4 w-4" aria-hidden /></button></div>
                <p v-if="touched && incoming.length && errs[incoming.indexOf(d)]" class="mt-1.5 text-xs text-bad">{{ errs[incoming.indexOf(d)] }}</p>
              </div>
              <button type="button" class="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink hover:underline" @click="draft.push({ name: '', email: '', note: '' })"><Plus class="h-4 w-4" aria-hidden /> Add another person</button>
            </div>
            <div v-else class="mt-4">
              <label for="paste" class="text-sm font-semibold">One person per line: name, email, note (optional)</label>
              <textarea id="paste" v-model="pasted" rows="7" :class="[inputCls, 'mt-1.5 font-mono']" placeholder="Ada Okafor, ada@example.com, Press&#10;Bola Adeyemi, bola@example.com" />
              <ul v-if="touched && incoming.length" class="mt-2 space-y-1 text-xs text-bad"><li v-for="(r, i) in incoming" v-show="errs[i]" :key="i">Line {{ i + 1 }} ({{ r.name || 'no name' }}): {{ errs[i] }}</li></ul>
              <p v-else-if="incoming.length" class="mt-2 text-xs text-mute">{{ incoming.length }} {{ incoming.length === 1 ? 'person' : 'people' }} found.</p>
            </div>
            <label class="mt-5 flex items-start gap-3 text-sm"><input v-model="notify" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> Email each guest their own ticket and entry code.</label>
            <p v-if="touched && !incoming.length" class="mt-2 text-sm text-bad">Add at least one person.</p>
            <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = false">Cancel</UiAppButton><UiAppButton block @click="addGuests">Add {{ incoming.length || '' }} {{ incoming.length === 1 ? 'guest' : 'guests' }}</UiAppButton></div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
