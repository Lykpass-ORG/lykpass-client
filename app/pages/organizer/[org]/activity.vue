<script setup lang="ts">
import { BadgeCheck, CalendarDays, ChevronDown, Copy, FileDown, History, Laptop, RefreshCw, ShieldAlert, Smartphone, Sparkles, UserRound, UsersRound, Wallet, X } from 'lucide-vue-next'
import type { ApiAuditChange, ApiAuditEntry, AuditCategory, AuditQuery } from '~/utils/api'

// The organizer's activity log: everything anyone did here, newest first, written for people.
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.activity')} · Lykpass` }))
const audit = useAudit()
const toast = useToast()
const route = useRoute()
const router = useRouter()
const { workspace, workspaceName, can } = useOrgRole()
const allowed = computed(() => can('audit.view'))

// The reader's own clock: an owner in Berlin reads Berlin times, whatever the events' time zones are.
const zone = import.meta.client ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined

/* ---- filters (kept in the address, so a filtered view can be shared or bookmarked) ---- */
const categories: { key: AuditCategory; icon: Component }[] = [
  { key: 'events', icon: CalendarDays },
  { key: 'team', icon: UsersRound },
  { key: 'payouts', icon: Wallet },
  { key: 'verification', icon: BadgeCheck },
  { key: 'profile', icon: UserRound },
]
const iconOf = (c: AuditCategory) => categories.find((x) => x.key === c)?.icon ?? History
type Period = 'any' | 'today' | 'd7' | 'd30' | 'd90' | 'y1'
const periods: Period[] = ['any', 'today', 'd7', 'd30', 'd90', 'y1']
const q = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : '')
const category = computed(() => q('category') as AuditCategory | '')
const actor = computed(() => q('person'))
const period = computed<Period>(() => (periods.includes(q('period') as Period) ? (q('period') as Period) : 'any'))
const important = computed(() => q('important') === '1')
const eventId = computed(() => q('event'))
const eventName = computed(() => q('name'))
const setFilter = (patch: Record<string, string | null>) => {
  const query: Record<string, string> = {}
  for (const [k, v] of Object.entries({ ...route.query, ...patch })) if (typeof v === 'string' && v && !(k === 'period' && v === 'any')) query[k] = v
  void router.replace({ query })
}
const filtered = computed(() => !!(category.value || actor.value || period.value !== 'any' || important.value || eventId.value))
const clearFilters = () => void router.replace({ query: {} })

const since = (p: Period): string | undefined => {
  if (p === 'any') return undefined
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const days = { today: 0, d7: 6, d30: 29, d90: 89, y1: 364 }[p]
  d.setDate(d.getDate() - days)
  return d.toISOString()
}
const queryNow = (): AuditQuery => ({
  category: category.value || undefined,
  actor_id: actor.value || undefined,
  severity: important.value ? 'CRITICAL' : undefined,
  since: since(period.value),
  subject_type: eventId.value ? 'EVENT' : undefined,
  subject_id: eventId.value || undefined,
})

/* ---- the list ---- */
const entries = ref<ApiAuditEntry[] | null>(null)
const next = ref<string | null>(null)
const failed = ref(false)
const loadingMore = ref(false)
// Everyone seen in the log so far, for the "Who" filter: removed members included.
const people = ref(new Map<string, string>())
const remember = (list: ApiAuditEntry[]) => {
  for (const e of list) if (e.actor.type === 'USER' && e.actor.id && !people.value.has(e.actor.id)) people.value.set(e.actor.id, e.actor.is_you ? `${e.actor.name} (${t('audit.you')})` : e.actor.name)
}
let generation = 0
const load = async () => {
  const mine = ++generation
  failed.value = false
  entries.value = null
  next.value = null
  open.value = new Set()
  try {
    const res = await audit.page(queryNow())
    if (mine !== generation) return // the filters changed while this was loading
    entries.value = res.items
    next.value = res.next
    remember(res.items)
  } catch { if (mine === generation) failed.value = true }
}
const more = async () => {
  if (!next.value || loadingMore.value) return
  loadingMore.value = true
  const mine = generation
  try {
    const res = await audit.page(queryNow(), next.value)
    if (mine !== generation) return
    entries.value = [...(entries.value ?? []), ...res.items]
    next.value = res.next
    remember(res.items)
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('audit.loadError'), { tone: 'bad' }) } finally { loadingMore.value = false }
}
watch([() => workspace.value?.organizer_id, allowed, () => route.query], () => { if (allowed.value) void load() }, { immediate: true, deep: true })
// A new organizer has other people: forget the old ones.
watch(() => workspace.value?.organizer_id, () => { people.value = new Map() })

// Older pages load by themselves as the reader reaches the end; the button stays for keyboards.
const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
onMounted(() => {
  observer = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) void more() }, { rootMargin: '400px' })
  watch(sentinel, (el, old) => { if (old) observer?.unobserve(old); if (el) observer?.observe(el) }, { immediate: true })
})
onBeforeUnmount(() => observer?.disconnect())

/* ---- grouping by day, in the reader's time ---- */
const dayKey = (iso: string) => fmtDate(iso, { year: 'numeric', month: '2-digit', day: '2-digit' }, zone)
const dayTitle = (iso: string) => {
  const key = dayKey(iso)
  const now = new Date()
  if (key === dayKey(now.toISOString())) return t('audit.today')
  if (key === dayKey(new Date(now.getTime() - 86_400_000).toISOString())) return t('audit.yesterday')
  return fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: new Date(iso).getFullYear() === now.getFullYear() ? undefined : 'numeric' }, zone)
}
const days = computed(() => {
  const out: { key: string; title: string; items: ApiAuditEntry[] }[] = []
  for (const e of entries.value ?? []) {
    const key = dayKey(e.occurred_at)
    const last = out[out.length - 1]
    if (last?.key === key) last.items.push(e)
    else out.push({ key, title: dayTitle(e.occurred_at), items: [e] })
  }
  return out
})
const time = (iso: string) => fmtDate(iso, { hour: '2-digit', minute: '2-digit' }, zone)
const fullTime = (iso: string) => fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }, zone)

/* ---- one entry ---- */
const open = ref(new Set<string>())
const toggle = (id: string) => { const s = new Set(open.value); if (s.has(id)) s.delete(id); else s.add(id); open.value = s }
const device = (ua: string | null) => {
  if (!ua) return ''
  const d = describeDevice(ua)
  return d.browser && d.os ? t('audit.browserOn', { browser: d.browser, os: d.os }) : d.browser || d.os || t('audit.unknownDevice')
}
const isMobile = (ua: string | null) => !!ua && describeDevice(ua).mobile
const actorName = (e: ApiAuditEntry) => (e.actor.is_you ? t('audit.you') : e.actor.name)
const initial = (e: ApiAuditEntry) => (e.actor.name || '?').trim().slice(0, 1).toUpperCase()

const blank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)
/** One side of a change, the way a person would write it. */
const show = (c: ApiAuditChange, v: unknown): string => {
  if (blank(v)) return t('audit.empty')
  switch (c.format) {
    case 'money': return typeof v === 'number' && c.currency ? fmtNaira(fromMinor(v, c.currency), c.currency) : String(v)
    case 'datetime': return typeof v === 'string' ? fmtDate(v, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }, zone) : String(v)
    case 'number': return typeof v === 'number' ? fmtNumber(v) : String(v)
    case 'list': return Array.isArray(v) ? v.join(', ') : String(v)
  }
  if (typeof v === 'boolean') return v ? t('audit.yes') : t('audit.no')
  if (typeof v === 'object') return t('audit.updated')
  return String(v)
}
const longText = (c: ApiAuditChange) => c.format === 'long_text' || (typeof c.after === 'object' && c.after !== null) || (typeof c.before === 'object' && c.before !== null)
const copyRef = async (e: ApiAuditEntry) => {
  try { await navigator.clipboard.writeText(e.request_id ?? e.id); toast.push(t('audit.copied')) } catch { /* no clipboard: the reference stays on screen */ }
}

/* ---- export: the filtered log as a spreadsheet, built here from the same pages ---- */
const EXPORT_CAP = 5000
const exporting = ref(false)
const cell = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
const exportCsv = async () => {
  if (exporting.value) return
  exporting.value = true
  try {
    const rows: ApiAuditEntry[] = []
    let cursor: string | null = null
    do {
      const res = await audit.page(queryNow(), cursor, 100)
      rows.push(...res.items)
      cursor = res.next
    } while (cursor && rows.length < EXPORT_CAP)
    const head = ['date', 'time', 'person', 'email', 'action', 'category', 'changes', 'important', 'ip', 'device', 'reference'].map((k) => t(`audit.csv.${k}`))
    const lines = rows.map((e) => [
      fmtDate(e.occurred_at, { year: 'numeric', month: '2-digit', day: '2-digit' }, zone),
      fmtDate(e.occurred_at, { hour: '2-digit', minute: '2-digit', second: '2-digit' }, zone),
      e.actor.name, e.actor.email ?? '', e.summary, t(`audit.categories.${e.category}`),
      e.changes.map((c) => (longText(c) ? `${c.label}: ${t('audit.updated')}` : `${c.label}: ${show(c, c.before)} → ${show(c, c.after)}`)).join(' | '),
      e.severity === 'CRITICAL' ? t('audit.yes') : '', e.ip_address ?? '', device(e.user_agent), e.request_id ?? e.id,
    ].map((v) => cell(String(v))).join(','))
    // The byte-order mark makes Excel read the accents and currency signs right.
    const blob = new Blob(['﻿' + [head.map(cell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `lykpass-activity-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    toast.push(t(rows.length >= EXPORT_CAP && cursor ? 'audit.exportCap' : 'audit.exported', { n: fmtNumber(rows.length) }))
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('audit.loadError'), { tone: 'bad' }) } finally { exporting.value = false }
}

const personOpts = computed(() => [{ value: '', label: t('audit.filters.anyone') }, ...[...people.value].map(([value, label]) => ({ value, label }))])
const periodOpts = computed(() => periods.map((p) => ({ value: p, label: t(`audit.periods.${p}`) })))
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h2 class="font-display text-3xl font-semibold">{{ t('org.nav.activity') }}</h2>
        <p class="mt-1 max-w-2xl text-mute">{{ t('audit.intro', { org: workspaceName }) }}</p>
      </div>
      <UiAppButton v-if="allowed" variant="soft" :disabled="exporting || !entries?.length" @click="exportCsv">
        <FileDown class="h-4 w-4" aria-hidden /> {{ exporting ? t('audit.exporting') : t('audit.export') }}
      </UiAppButton>
    </header>

    <!-- Managers and door staff: the log shows who did what to money and access, so owners keep it. -->
    <section v-if="!allowed" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-surface text-mute ring-1 ring-sep"><History class="h-5 w-5" aria-hidden /></span>
      <h3 class="mt-3 font-display text-lg font-semibold">{{ t('audit.ownerOnly.title') }}</h3>
      <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ t('audit.ownerOnly.body', { org: workspaceName }) }}</p>
    </section>

    <template v-else>
      <!-- Filters: what kind, who, when, and only what matters most. -->
      <section class="space-y-3" :aria-label="t('audit.filters.label')">
        <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" :aria-label="t('audit.filters.label')">
          <button type="button" role="radio" :aria-checked="!category" class="shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition-colors" :class="!category ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-sep hover:bg-tint'" @click="setFilter({ category: null })">{{ t('audit.filters.all') }}</button>
          <button v-for="c in categories" :key="c.key" type="button" role="radio" :aria-checked="category === c.key" class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition-colors" :class="category === c.key ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-sep hover:bg-tint'" @click="setFilter({ category: c.key })">
            <component :is="c.icon" class="h-4 w-4" aria-hidden /> {{ t(`audit.categories.${c.key}`) }}
          </button>
        </div>
        <div class="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <UiAppSelect :model-value="actor" :options="personOpts" :label="t('audit.filters.person')" size="sm" :icon="UserRound" @update:model-value="(v: string) => setFilter({ person: v || null })" />
          <UiAppSelect :model-value="period" :options="periodOpts" :label="t('audit.filters.period')" size="sm" :icon="CalendarDays" @update:model-value="(v: Period) => setFilter({ period: v })" />
          <button type="button" role="switch" :aria-checked="important" class="inline-flex items-center justify-center gap-2 rounded-card px-3.5 py-2 text-sm font-semibold ring-1 transition-colors" :class="important ? 'bg-bad-tint text-bad ring-bad/30' : 'bg-surface ring-line hover:bg-tint'" @click="setFilter({ important: important ? null : '1' })">
            <ShieldAlert class="h-4 w-4" aria-hidden /> {{ t('audit.filters.important') }}
          </button>
        </div>
        <div v-if="filtered" class="flex flex-wrap items-center gap-2">
          <span v-if="eventId" class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-tint px-3 py-1.5 text-sm font-semibold">
            <span class="truncate">{{ t('audit.filters.event', { name: eventName || '…' }) }}</span>
            <button type="button" class="grid h-5 w-5 shrink-0 place-items-center rounded-full hover:bg-tint-2" :aria-label="t('common.close')" @click="setFilter({ event: null, name: null })"><X class="h-3.5 w-3.5" aria-hidden /></button>
          </span>
          <button type="button" class="rounded-full px-3 py-1.5 text-sm font-semibold text-brand-ink hover:bg-tint" @click="clearFilters">{{ t('audit.filters.clear') }}</button>
        </div>
      </section>

      <div v-if="failed" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 text-sm ring-1 ring-sep" role="alert">
        <span>{{ t('audit.loadError') }}</span>
        <UiAppButton variant="soft" @click="load"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('audit.retry') }}</UiAppButton>
      </div>

      <!-- Loading: the shape of what's coming. -->
      <ul v-else-if="!entries" class="overflow-hidden rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')">
        <li v-for="i in 6" :key="i" class="flex items-start gap-3 px-4 py-4" :class="i > 1 ? 'border-t border-sep' : ''">
          <span class="h-10 w-10 shrink-0 animate-pulse rounded-full bg-line" />
          <span class="flex-1 space-y-2"><span class="block h-4 w-3/4 animate-pulse rounded bg-line" /><span class="block h-3 w-40 animate-pulse rounded bg-line" /></span>
        </li>
      </ul>

      <section v-else-if="!entries.length" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
        <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-mute"><History class="h-5 w-5" aria-hidden /></span>
        <h3 class="mt-3 font-display text-lg font-semibold">{{ filtered ? t('audit.noMatchTitle') : t('audit.emptyTitle') }}</h3>
        <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ filtered ? t('audit.noMatchBody') : t('audit.emptyBody') }}</p>
        <UiAppButton v-if="filtered" class="mt-4" variant="soft" @click="clearFilters">{{ t('audit.filters.clear') }}</UiAppButton>
      </section>

      <div v-else class="space-y-6">
        <section v-for="d in days" :key="d.key" :aria-labelledby="`day-${d.key}`">
          <h3 :id="`day-${d.key}`" class="sticky top-0 z-[1] -mx-1 mb-2 bg-paper/90 px-1 py-1.5 text-sm font-semibold text-mute backdrop-blur">{{ d.title }}</h3>
          <ol class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
            <li v-for="(e, i) in d.items" :key="e.id" :class="i ? 'border-t border-sep' : ''">
              <button type="button" class="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-tint/60" :aria-expanded="open.has(e.id)" :aria-controls="`ad-${e.id}`" @click="toggle(e.id)">
                <!-- Who: a person's initial, or LykPass's own mark for support and automatic updates. -->
                <span class="relative shrink-0">
                  <span v-if="e.actor.type === 'USER'" class="grid h-10 w-10 place-items-center rounded-full bg-tint-2 text-sm font-semibold" aria-hidden="true">{{ initial(e) }}</span>
                  <span v-else class="grid h-10 w-10 place-items-center rounded-full bg-brand-ink/10 text-brand-ink" aria-hidden="true"><Sparkles class="h-4 w-4" /></span>
                  <span class="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-surface text-mute ring-1 ring-sep" aria-hidden="true"><component :is="iconOf(e.category)" class="h-3 w-3" /></span>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-[0.95rem] leading-snug"><span class="font-semibold">{{ actorName(e) }}</span> <span class="text-ink/80">· {{ e.summary }}</span></span>
                  <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem] text-mute">
                    <time :datetime="e.occurred_at" :title="fullTime(e.occurred_at)" class="tabular">{{ time(e.occurred_at) }}</time>
                    <span v-if="e.changes.length" aria-hidden="true">·</span>
                    <span v-if="e.changes.length">{{ e.changes.map((c) => c.label).slice(0, 3).join(', ') }}{{ e.changes.length > 3 ? ` +${e.changes.length - 3}` : '' }}</span>
                    <span v-if="e.severity === 'CRITICAL'" class="rounded-tag bg-bad-tint px-2 py-0.5 text-[0.7rem] font-semibold text-bad">{{ t('audit.important') }}</span>
                  </span>
                </span>
                <ChevronDown class="mt-1 h-4 w-4 shrink-0 text-mute transition-transform" :class="open.has(e.id) ? 'rotate-180' : ''" aria-hidden />
                <span class="sr-only">{{ open.has(e.id) ? t('audit.hideDetails') : t('audit.details') }}</span>
              </button>

              <div v-if="open.has(e.id)" :id="`ad-${e.id}`" class="space-y-4 border-t border-sep bg-paper/50 px-4 py-4 sm:pl-[4.25rem]">
                <p v-if="e.actor.type !== 'USER'" class="text-sm text-mute">{{ e.actor.type === 'ADMIN' ? t('audit.staffHint') : t('audit.systemHint') }}</p>

                <div v-if="e.changes.length">
                  <h4 class="text-sm font-semibold">{{ t('audit.changed') }}</h4>
                  <dl class="mt-2 divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
                    <div v-for="c in e.changes" :key="c.field" class="grid gap-1 px-3.5 py-2.5 text-sm sm:grid-cols-[10rem_1fr]">
                      <dt class="font-semibold">{{ c.label }}</dt>
                      <dd v-if="longText(c)" class="text-mute">{{ t('audit.updated') }}</dd>
                      <dd v-else class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span class="sr-only">{{ t('audit.before') }}:</span>
                        <span class="min-w-0 break-words text-mute line-through decoration-mute/40" :class="blank(c.before) ? 'italic no-underline' : ''">{{ show(c, c.before) }}</span>
                        <span aria-hidden="true" class="text-mute">→</span>
                        <span class="sr-only">{{ t('audit.after') }}:</span>
                        <span class="min-w-0 break-words font-semibold" :class="blank(c.after) ? 'italic font-normal text-mute' : ''">{{ show(c, c.after) }}</span>
                      </dd>
                    </div>
                  </dl>
                </div>

                <dl class="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div class="min-w-0"><dt class="text-mute">{{ t('audit.when') }}</dt><dd>{{ fullTime(e.occurred_at) }}</dd></div>
                  <div v-if="e.actor.email" class="min-w-0"><dt class="text-mute">{{ t('audit.csv.person') }}</dt><dd class="truncate" :title="e.actor.email">{{ e.actor.name }} · {{ e.actor.email }}</dd></div>
                  <div v-if="e.user_agent" class="min-w-0"><dt class="text-mute">{{ t('audit.device') }}</dt><dd class="flex items-center gap-1.5"><component :is="isMobile(e.user_agent) ? Smartphone : Laptop" class="h-4 w-4 text-mute" aria-hidden /> {{ device(e.user_agent) }}</dd></div>
                  <div v-if="e.ip_address" class="min-w-0"><dt class="text-mute">{{ t('audit.ip') }}</dt><dd class="tabular">{{ e.ip_address }}</dd></div>
                  <div class="min-w-0 sm:col-span-2">
                    <dt class="text-mute">{{ t('audit.ref') }}</dt>
                    <dd class="flex flex-wrap items-center gap-2">
                      <code class="break-all rounded bg-tint px-1.5 py-0.5 text-[0.8rem]">{{ e.request_id ?? e.id }}</code>
                      <button type="button" class="inline-flex items-center gap-1 rounded-ctl px-2 py-1 text-[0.8rem] font-semibold text-brand-ink hover:bg-tint" @click="copyRef(e)"><Copy class="h-3.5 w-3.5" aria-hidden /> {{ t('audit.copy') }}</button>
                    </dd>
                    <p class="mt-1 text-[0.8rem] text-mute">{{ t('audit.refHint') }}</p>
                  </div>
                </dl>
              </div>
            </li>
          </ol>
        </section>

        <div ref="sentinel" class="text-center">
          <UiAppButton v-if="next" variant="soft" :disabled="loadingMore" @click="more">{{ loadingMore ? t('audit.loadingMore') : t('audit.more') }}</UiAppButton>
          <p v-else class="text-sm text-mute">{{ t('audit.end') }}</p>
        </div>
      </div>
    </template>
  </div>
</template>
