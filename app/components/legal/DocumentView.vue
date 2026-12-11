<script setup lang="ts">
import { ArrowRight, CalendarClock, Check, ChevronRight, Clock, History, Info, Languages, Link2, ListTree, Printer, Sparkles } from 'lucide-vue-next'
import { legalReadingMinutes, type ApiLegalDocument, type ApiLegalVersionRef } from '~/utils/legal'

/*
 * One version of a legal document. Built to be read, not skimmed past:
 * - the version, its status and its dates are always at the top, with a picker to switch versions;
 * - an earlier or announced version says so plainly, with a way back to the one in force;
 * - sections added or changed since the version before are marked, and can be shown on their own;
 * - a table of contents follows the reader (beside the text on wide screens, folded on phones);
 * - every section has a link to copy, and the page prints cleanly.
 */
const props = defineProps<{ doc: ApiLegalDocument }>()
const { t, locale, locales } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const toast = useToast()
const router = useRouter()

const long = (iso: string) => fmtDate(iso, { day: 'numeric', month: 'long', year: 'numeric' })
const pathOf = (v: ApiLegalVersionRef | string) => {
  const version = typeof v === 'string' ? v : v.version
  return localePath(version === props.doc.current_version ? `/legal/${props.doc.key}` : `/legal/${props.doc.key}/versions/${version}`)
}
const here = computed(() => props.doc.history.findIndex((h) => h.version === props.doc.version))
// The version that replaced this one (history is newest first), for "in force from … until …".
const replacedBy = computed(() => (here.value > 0 ? props.doc.history[here.value - 1] : null))
const announced = computed(() => (props.doc.status === 'CURRENT' ? props.doc.history.find((h) => h.status === 'UPCOMING' && h.version !== props.doc.version) ?? null : null))
const current = computed(() => props.doc.history.find((h) => h.status === 'CURRENT') ?? null)
const minutes = computed(() => legalReadingMinutes(props.doc.sections))
const languageName = (code: string) => locales.value.find((l) => l.code === code)?.name ?? code
const fellBack = computed(() => props.doc.locale !== locale.value)
const translated = computed(() => props.doc.locale !== 'en')

// What changed against the version before.
const changed = computed(() => props.doc.sections.filter((s) => s.change))
const counts = computed(() => ({
  added: changed.value.filter((s) => s.change === 'ADDED').length,
  updated: changed.value.filter((s) => s.change === 'CHANGED').length,
  removed: props.doc.removed_sections.length,
}))
const hasChanges = computed(() => !!props.doc.compared_to && counts.value.added + counts.value.updated + counts.value.removed > 0)
const onlyChanged = ref(false)
watch(() => props.doc.version, () => { onlyChanged.value = false })
const numbered = computed(() => props.doc.sections.map((s, i) => ({ ...s, n: i + 1 })))
const shown = computed(() => (onlyChanged.value ? numbered.value.filter((s) => s.change) : numbered.value))

// The section being read, for the table of contents.
const active = ref<string | null>(null)
let observer: IntersectionObserver | null = null
const observe = () => {
  observer?.disconnect()
  if (typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
    if (visible[0]) active.value = visible[0].target.id
  }, { rootMargin: '-15% 0px -70% 0px' })
  for (const s of shown.value) { const el = document.getElementById(s.id); if (el) observer.observe(el) }
}
onMounted(() => nextTick(observe))
watch(shown, () => nextTick(observe))
onBeforeUnmount(() => observer?.disconnect())

const tocOpen = ref(false)
const go = (id: string) => {
  tocOpen.value = false
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(history.state, '', `#${id}`)
  active.value = id
}
const copyLink = async (id: string) => {
  const url = `${location.origin}${location.pathname}#${id}`
  try { await navigator.clipboard.writeText(url); toast.push(t('legal.doc.copied')) }
  catch { history.replaceState(history.state, '', `#${id}`) }
}
const printPage = () => window.print()
const pick = (e: Event) => router.push(pathOf((e.target as HTMLSelectElement).value))
const statusCls: Record<string, string> = {
  CURRENT: 'bg-ok-tint text-ok',
  UPCOMING: 'bg-info-tint text-info',
  ARCHIVED: 'bg-tint text-mute',
}
</script>

<template>
  <div class="mx-auto max-w-[78rem] px-5 pt-8 sm:px-8 print:max-w-none print:px-0 print:pt-0">
    <!-- Breadcrumb -->
    <nav :aria-label="t('legal.doc.breadcrumb')" class="print:hidden">
      <ol class="flex min-w-0 flex-wrap items-center gap-1 text-sm text-mute">
        <li><NuxtLink :to="localePath('/')" class="inline-flex items-center hover:text-ink max-sm:min-h-10">Lykpass</NuxtLink></li>
        <li aria-hidden><ChevronRight class="h-3.5 w-3.5" :stroke-width="1.5" /></li>
        <li><NuxtLink :to="localePath('/legal')" class="inline-flex items-center hover:text-ink max-sm:min-h-10">{{ t('legal.hub.title') }}</NuxtLink></li>
        <li aria-hidden><ChevronRight class="h-3.5 w-3.5" :stroke-width="1.5" /></li>
        <li class="min-w-0 truncate text-ink" aria-current="page">{{ doc.title }}</li>
      </ol>
    </nav>

    <!-- Title and version -->
    <header class="mt-6 border-b-2 border-ink pb-6">
      <h1 class="font-display text-4xl font-semibold leading-[1.05] hyphens-auto [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl">{{ doc.title }}</h1>
      <p class="mt-4 max-w-2xl text-lg leading-relaxed text-mute">{{ doc.summary }}</p>
      <div class="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
        <span class="inline-flex items-center gap-1.5 rounded-tag px-2 py-1 text-xs font-medium" :class="statusCls[doc.status]">
          <Check v-if="doc.status === 'CURRENT'" class="h-3.5 w-3.5" :stroke-width="2" aria-hidden />
          <CalendarClock v-else-if="doc.status === 'UPCOMING'" class="h-3.5 w-3.5" :stroke-width="2" aria-hidden />
          <History v-else class="h-3.5 w-3.5" :stroke-width="2" aria-hidden />
          {{ t(`legal.status.${doc.status}`) }}
        </span>
        <span class="meta">{{ t('legal.doc.version', { version: doc.version }) }}</span>
        <span class="text-mute">
          <template v-if="doc.status === 'UPCOMING'">{{ t('legal.doc.takesEffect', { date: long(doc.effective_at) }) }}</template>
          <template v-else-if="doc.status === 'ARCHIVED' && replacedBy">{{ t('legal.doc.applied', { from: long(doc.effective_at), to: long(replacedBy.effective_at) }) }}</template>
          <template v-else>{{ t('legal.doc.inForce', { date: long(doc.effective_at) }) }}</template>
        </span>
        <span class="inline-flex items-center gap-1.5 text-mute print:hidden"><Clock class="h-3.5 w-3.5" :stroke-width="1.5" aria-hidden />{{ t('legal.doc.minutes', { n: minutes }, minutes) }}</span>
      </div>
      <div class="mt-5 flex flex-wrap items-end gap-3 print:hidden">
        <label class="min-w-0 max-sm:w-full">
          <span class="mb-1 block text-xs font-medium text-mute">{{ t('legal.doc.pickVersion') }}</span>
          <select class="field-draw min-h-11 w-full max-w-full rounded-ctl border border-line bg-surface py-2 pl-3 pr-9 text-base sm:w-auto sm:text-[0.95rem]" :value="doc.version" @change="pick">
            <option v-for="h in doc.history" :key="h.version" :value="h.version" :selected="h.version === doc.version">{{ h.version }} · {{ t(`legal.status.${h.status}`) }}</option>
          </select>
        </label>
        <UiAppButton variant="outline" class="max-sm:flex-1 max-sm:whitespace-normal" @click="go('history')"><History class="h-4 w-4" :stroke-width="1.5" aria-hidden />{{ t('legal.doc.allVersions', { n: doc.history.length }) }}</UiAppButton>
        <UiAppButton variant="ghost" @click="printPage"><Printer class="h-4 w-4" :stroke-width="1.5" aria-hidden />{{ t('legal.doc.print') }}</UiAppButton>
      </div>
    </header>

    <!-- What the reader needs to know before reading -->
    <div class="mt-6 space-y-3 print:hidden">
      <div v-if="doc.status === 'ARCHIVED'" role="note" class="flex flex-col gap-3 rounded-card bg-warn-tint p-4 text-warn sm:flex-row sm:items-center sm:justify-between">
        <p class="flex gap-2.5"><History class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0" :stroke-width="1.5" aria-hidden /><span>{{ t('legal.banner.archived') }}</span></p>
        <UiAppButton v-if="doc.current_version" variant="night" class="w-full shrink-0 sm:w-auto" :to="pathOf(doc.current_version)">{{ t('legal.banner.readCurrent') }}<ArrowRight class="h-4 w-4" aria-hidden /></UiAppButton>
      </div>
      <div v-else-if="doc.status === 'UPCOMING'" role="note" class="flex flex-col gap-3 rounded-card bg-info-tint p-4 text-info sm:flex-row sm:items-center sm:justify-between">
        <p class="flex gap-2.5"><CalendarClock class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0" :stroke-width="1.5" aria-hidden /><span>{{ t('legal.banner.upcoming', { date: long(doc.effective_at) }) }}</span></p>
        <UiAppButton v-if="doc.current_version" variant="night" class="w-full shrink-0 sm:w-auto" :to="pathOf(doc.current_version)">{{ t('legal.banner.readCurrent') }}<ArrowRight class="h-4 w-4" aria-hidden /></UiAppButton>
      </div>
      <div v-if="announced" role="note" class="flex flex-col gap-3 rounded-card bg-info-tint p-4 text-info sm:flex-row sm:items-center sm:justify-between">
        <p class="flex gap-2.5"><CalendarClock class="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0" :stroke-width="1.5" aria-hidden /><span>{{ t('legal.banner.announced', { date: long(announced.effective_at) }) }}</span></p>
        <UiAppButton variant="night" class="w-full shrink-0 sm:w-auto" :to="pathOf(announced)">{{ t('legal.banner.preview') }}<ArrowRight class="h-4 w-4" aria-hidden /></UiAppButton>
      </div>
      <p v-if="fellBack" role="note" class="flex gap-2.5 rounded-card bg-tint p-4 text-sm">
        <Languages class="mt-0.5 h-4 w-4 shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
        <span>{{ t('legal.banner.fallback', { language: languageName(locale) }) }}</span>
      </p>
    </div>

    <div class="mt-8 grid gap-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-14 print:block">
      <!-- Table of contents -->
      <aside class="print:hidden">
        <div class="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:pb-6">
          <button type="button" class="flex min-h-11 w-full items-center justify-between gap-3 rounded-ctl border border-line bg-surface px-4 text-left font-medium lg:hidden" :aria-expanded="tocOpen" aria-controls="legal-toc" @click="tocOpen = !tocOpen">
            <span class="inline-flex items-center gap-2"><ListTree class="h-4 w-4 text-mute" :stroke-width="1.5" aria-hidden />{{ t('legal.doc.toc') }}</span>
            <ChevronRight class="h-4 w-4 transition-transform duration-200" :class="tocOpen ? 'rotate-90' : ''" aria-hidden />
          </button>
          <nav id="legal-toc" :aria-label="t('legal.doc.toc')" class="mt-2 lg:mt-0 lg:block" :class="tocOpen ? 'block' : 'hidden'">
            <p class="meta mb-3 hidden lg:block">{{ t('legal.doc.toc') }}</p>
            <ol class="space-y-0.5 border-l border-line">
              <li v-for="s in shown" :key="s.id">
                <a :href="`#${s.id}`" class="-ml-px flex gap-2.5 border-l-2 py-1.5 pl-3.5 pr-2 text-sm leading-snug transition-colors duration-150 max-lg:py-2.5" :class="active === s.id ? 'border-brand font-medium text-ink' : 'border-transparent text-mute hover:text-ink'" :aria-current="active === s.id ? 'location' : undefined" @click.prevent="go(s.id)">
                  <span class="w-5 shrink-0 tabular-nums opacity-70">{{ s.n }}.</span>
                  <span class="min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">{{ s.title }}</span>
                  <span v-if="s.change" class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" :title="t(`legal.change.${s.change}`)" />
                </a>
              </li>
              <li><a href="#history" class="-ml-px flex gap-2.5 border-l-2 border-transparent py-1.5 pl-3.5 text-sm text-mute hover:text-ink max-lg:py-2.5" @click.prevent="go('history')"><History class="mt-0.5 h-3.5 w-3.5 shrink-0" :stroke-width="1.5" aria-hidden />{{ t('legal.history.title') }}</a></li>
            </ol>
          </nav>
        </div>
      </aside>

      <div class="min-w-0">
        <!-- What changed -->
        <section v-if="hasChanges" class="mb-10 rounded-panel border border-line bg-surface p-5 sm:p-6 print:hidden" aria-labelledby="legal-changes">
          <h2 id="legal-changes" class="flex items-center gap-2 font-display text-2xl font-semibold"><Sparkles class="h-5 w-5 text-brand" :stroke-width="1.5" aria-hidden />{{ t('legal.changes.title') }}</h2>
          <p class="mt-1 text-sm text-mute">{{ t('legal.changes.against', { version: doc.compared_to }) }}</p>
          <p v-if="doc.change_summary" class="mt-3 leading-relaxed">{{ doc.change_summary }}</p>
          <ul class="mt-4 flex flex-wrap gap-2 text-xs font-medium">
            <li v-if="counts.updated" class="rounded-tag bg-brand/12 px-2 py-1 text-brand-ink">{{ t('legal.changes.updated', { n: counts.updated }, counts.updated) }}</li>
            <li v-if="counts.added" class="rounded-tag bg-ok-tint px-2 py-1 text-ok">{{ t('legal.changes.added', { n: counts.added }, counts.added) }}</li>
            <li v-if="counts.removed" class="rounded-tag bg-bad-tint px-2 py-1 text-bad">{{ t('legal.changes.removed', { n: counts.removed }, counts.removed) }}</li>
          </ul>
          <p v-if="doc.removed_sections.length" class="mt-3 text-sm text-mute">{{ t('legal.changes.removedList', { list: doc.removed_sections.map((r) => r.title).join(' · ') }) }}</p>
          <UiAppButton v-if="changed.length" class="mt-4 max-sm:w-full max-sm:whitespace-normal" :variant="onlyChanged ? 'night' : 'outline'" :aria-pressed="onlyChanged" @click="onlyChanged = !onlyChanged">
            {{ onlyChanged ? t('legal.changes.showAll') : t('legal.changes.onlyChanged') }}
          </UiAppButton>
        </section>

        <!-- The document -->
        <article :lang="doc.locale" class="max-w-[46rem] text-[1.0625rem] leading-[1.75] text-ink-2">
          <section v-for="s in shown" :id="s.id" :key="s.id" class="group scroll-mt-24 border-t border-line py-8 first:border-t-0 first:pt-0" :class="s.change ? 'relative before:absolute before:-left-4 before:top-8 before:bottom-8 before:w-[3px] before:rounded-full before:bg-brand/70 sm:before:-left-6 print:before:hidden' : ''" :aria-labelledby="`${s.id}-h`">
            <div class="flex items-start gap-3">
              <h2 :id="`${s.id}-h`" class="min-w-0 flex-1 font-display text-[1.65rem] font-semibold leading-tight text-ink hyphens-auto [overflow-wrap:anywhere]">
                <span class="mr-2 tabular-nums text-mute">{{ s.n }}.</span>{{ s.title }}
              </h2>
              <button type="button" class="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-mute opacity-60 before:absolute before:-inset-1 before:content-[''] sm:before:hidden active:bg-tint transition-opacity duration-150 hover:bg-tint hover:text-ink hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100 print:hidden" :aria-label="t('legal.doc.copyLink', { title: s.title })" @click="copyLink(s.id)">
                <Link2 class="h-4 w-4" :stroke-width="1.5" aria-hidden />
              </button>
            </div>
            <p v-if="s.change" class="mt-2 print:hidden">
              <span class="inline-flex items-center gap-1 rounded-tag px-2 py-0.5 text-xs font-medium" :class="s.change === 'ADDED' ? 'bg-ok-tint text-ok' : 'bg-brand/12 text-brand-ink'">{{ t(`legal.change.${s.change}`) }}</span>
            </p>
            <LegalBody class="mt-4" :body="s.body" />
          </section>
        </article>

        <p v-if="translated" class="mt-4 flex max-w-[46rem] gap-2.5 rounded-card bg-tint p-4 text-sm text-mute">
          <Info class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden />
          <span>{{ t('legal.doc.translation') }} <NuxtLink :to="switchLocalePath('en')" hreflang="en" class="font-medium text-ink underline underline-offset-2 print:hidden">{{ t('legal.doc.readEnglish') }}</NuxtLink></span>
        </p>

        <!-- Version history -->
        <section id="history" class="mt-14 max-w-[46rem] scroll-mt-24 border-t-2 border-ink pt-8 print:hidden" aria-labelledby="history-h">
          <h2 id="history-h" class="font-display text-3xl font-semibold">{{ t('legal.history.title') }}</h2>
          <p class="mt-2 text-mute">{{ t('legal.history.intro') }}</p>
          <ol class="mt-6">
            <li v-for="(h, i) in doc.history" :key="h.version" class="relative flex gap-4 pb-7 last:pb-0">
              <span class="relative flex w-3 shrink-0 justify-center" aria-hidden>
                <span class="mt-1.5 h-3 w-3 rounded-full ring-4 ring-paper" :class="h.version === doc.version ? 'bg-brand' : h.status === 'CURRENT' ? 'bg-ok' : h.status === 'UPCOMING' ? 'bg-info' : 'bg-line'" />
                <span v-if="i < doc.history.length - 1" class="absolute top-5 -bottom-1.5 w-px bg-line" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span class="font-medium tabular-nums">{{ t('legal.doc.version', { version: h.version }) }}</span>
                  <span class="rounded-tag px-1.5 py-0.5 text-xs font-medium" :class="statusCls[h.status]">{{ t(`legal.status.${h.status}`) }}</span>
                  <span class="text-sm text-mute">{{ h.status === 'UPCOMING' ? t('legal.doc.takesEffect', { date: long(h.effective_at) }) : t('legal.history.from', { date: long(h.effective_at) }) }}</span>
                </p>
                <p v-if="h.change_summary" class="mt-1.5 text-[0.95rem] leading-relaxed text-ink-2">{{ h.change_summary }}</p>
                <p class="mt-2 text-sm">
                  <span v-if="h.version === doc.version" class="inline-flex items-center gap-1 font-medium text-mute"><Check class="h-3.5 w-3.5" aria-hidden />{{ t('legal.history.reading') }}</span>
                  <NuxtLink v-else :to="pathOf(h)" class="inline-flex items-center gap-1 font-medium underline decoration-ink/30 underline-offset-[3px] hover:decoration-brand max-sm:min-h-10">{{ t('legal.history.read') }}<ArrowRight class="h-3.5 w-3.5" aria-hidden /></NuxtLink>
                </p>
              </div>
            </li>
          </ol>
        </section>

        <!-- Questions -->
        <section class="mt-14 flex max-w-[46rem] flex-col gap-4 rounded-panel bg-night p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6 print:hidden">
          <div class="min-w-0">
            <h2 class="font-display text-2xl font-semibold">{{ t('legal.help.title') }}</h2>
            <p class="mt-1 text-mute-on-ink">{{ t('legal.help.body') }}</p>
          </div>
          <UiAppButton :to="localePath('/support')" class="w-full shrink-0 sm:w-auto">{{ t('legal.help.cta') }}</UiAppButton>
        </section>
        <p class="mt-8 hidden text-sm print:block">{{ t('legal.doc.version', { version: doc.version }) }} · {{ t('legal.doc.inForce', { date: long(doc.effective_at) }) }} · app.lykpass.com{{ pathOf(doc.version) }}</p>
      </div>
    </div>
  </div>
</template>
