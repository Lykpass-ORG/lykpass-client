<script setup lang="ts">
import { CheckCircle2, Info, Wand2 } from 'lucide-vue-next'
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.marketing')} · Lykpass` }))
const list = usePublicOrgEvents()
const { slug, ev } = useChosenEvent(list)
watch(slug, () => (draft.value = null))
const over = computed(() => !!ev.value && (['ended', 'cancelled'].includes(ev.value.status) || new Date(ev.value.endsAt) < new Date()))
const thinking = ref(false)
const draft = ref<{ subjects: string[]; subject: string; body: string; segments: { id: string; label: string; on: boolean }[] } | null>(null)
const confirm = ref(false)
const sent = ref(false)
const gen = () => {
  const e = ev.value
  if (!e) return
  thinking.value = true; sent.value = false
  setTimeout(() => {
    const date = fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }, e.timezone)
    const from = priceFrom(e.tiers)
    const grp = e.tiers.find((t) => t.groupSize > 1)
    const subjects = [t('org.marketing.subj.when', { title: e.title, date, city: e.city }), from !== null ? t('org.marketing.subj.from', { price: naira(from, e.currency), title: e.title }) : t('org.marketing.subj.almost', { title: e.title }), grp ? t('org.marketing.subj.crew', { tier: grp.name, title: e.title }) : t('org.marketing.subj.spot', { title: e.title })]
    draft.value = {
      subjects, subject: subjects[0]!,
      body: [
        t('org.marketing.body.hi', { token: '{first_name}' }),
        e.summary,
        `${t('org.marketing.body.when', { date, time: `${fmtTime(e.startsAt, e.timezone)} ${zoneLabel(e.timezone, e.startsAt)}` })}\n${t('org.marketing.body.where', { venue: e.venue, city: e.city })}\n${from !== null ? t('org.marketing.body.from', { price: naira(from, e.currency) }) : ''}${grp ? ` ${t('org.marketing.body.group', { tier: grp.name, n: grp.groupSize })}` : ''}`,
        t('org.marketing.body.cta'),
        t('org.marketing.body.unsubscribe'),
      ].join('\n\n'),
      segments: [
        { id: 'past', label: t('org.marketing.seg.past', { category: categoryLabel(e.category), categoryLc: categoryLabel(e.category).toLowerCase() }), on: true },
        { id: 'saved', label: t('org.marketing.seg.saved'), on: true },
        { id: 'interest', label: t('org.marketing.seg.interest', { category: categoryLabel(e.category), categoryLc: categoryLabel(e.category).toLowerCase() }), on: false },
        { id: 'groups', label: t('org.marketing.seg.groups'), on: !!grp },
      ],
    }
    thinking.value = false
    // On a phone the draft opens below the fold: bring its top into view.
    if (window.matchMedia('(max-width: 1023px)').matches) nextTick(() => document.getElementById('mkt-draft')?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  }, 900)
}
const chosen = computed(() => draft.value?.segments.filter((s) => s.on) ?? [])
const approve = () => { confirm.value = false; sent.value = true }
const inputCls = 'mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3 field-draw focus:outline-none'
</script>

<template>
  <div class="max-w-3xl">
    <h1 class="font-display text-3xl font-semibold sm:text-4xl">{{ t('org.nav.marketing') }}</h1>
    <p class="mt-1 text-mute">{{ t('org.marketing.intro') }}</p>

    <!-- The event and what to do with it: side by side from tablets up (same height), stacked on a phone. -->
    <div class="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div class="min-w-0"><label for="evs" class="mb-1.5 block text-sm font-medium">{{ t('org.attendees.event') }}</label><OrgEventPicker id="evs" v-model="slug" :events="list" :label="t('org.attendees.event')" /></div>
      <UiAppButton size="lg" class="w-full sm:min-h-[3.875rem] sm:w-auto" :disabled="thinking || !ev || over" @click="gen"><Wand2 class="h-4 w-4" aria-hidden /> {{ thinking ? t('org.marketing.drafting') : t('org.marketing.draft') }}</UiAppButton>
    </div>

    <p v-if="over" class="mt-4 flex items-start gap-2 rounded-card bg-warn-tint p-4 text-sm text-warn" role="status"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('org.marketing.over') }}</p>
    <section v-if="draft && !over" id="mkt-draft" class="mt-8 scroll-mt-20 space-y-6" :aria-label="t('org.marketing.draftLabel')">
      <p class="flex items-center gap-2"><UiAiLabel /> <span class="text-sm text-mute">{{ t('org.marketing.nothingSent') }}</span></p>
      <div>
        <p class="mb-2 text-sm font-semibold">{{ t('org.marketing.subject') }}</p>
        <UiCollapse id="mkt-subjects" :title="t('org.marketing.suggestedSubjects')" ai :hint="draft.subject">
          <div class="space-y-2"><label v-for="s in draft.subjects" :key="s" class="flex min-h-11 cursor-pointer items-center gap-3 rounded-card border border-line bg-surface p-3 text-sm [overflow-wrap:anywhere] has-[:checked]:border-ink has-[:checked]:bg-tint"><input v-model="draft.subject" type="radio" :value="s" class="h-5 w-5 shrink-0 accent-[var(--brand)] sm:h-4 sm:w-4" /> <span class="min-w-0">{{ s }}</span></label></div>
        </UiCollapse>
        <input v-model="draft.subject" :aria-label="t('org.marketing.editSubject')" enterkeyhint="done" :class="[inputCls, 'mt-3']" />
      </div>
      <div><label for="body" class="text-sm font-medium">{{ t('org.marketing.copy') }}</label><textarea id="body" v-model="draft.body" rows="11" :class="inputCls" /></div>
      <div>
        <p class="mb-2 text-sm font-semibold">{{ t('org.marketing.audience') }}</p>
        <UiCollapse id="mkt-audience" :title="t('org.marketing.suggestedAudiences')" ai :hint="t('org.marketing.chosen', { n: chosen.length }, chosen.length)">
          <p class="mb-2 text-sm text-mute">{{ t('org.marketing.consentNote') }}</p>
          <div class="space-y-2"><label v-for="s in draft.segments" :key="s.id" class="flex min-h-11 cursor-pointer items-start gap-3 rounded-card border border-line bg-surface p-3 text-sm [overflow-wrap:anywhere] has-[:checked]:border-ink has-[:checked]:bg-tint"><input v-model="s.on" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" /> <span class="min-w-0">{{ s.label }}</span></label></div>
        </UiCollapse>
      </div>
      <p v-if="sent" class="flex items-start gap-3 rounded-card bg-ok-tint p-4 text-ok" role="status"><CheckCircle2 class="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> {{ t('org.marketing.sent', { n: chosen.length }, chosen.length) }}</p>
      <div class="flex flex-wrap items-center gap-3"><UiAppButton size="lg" class="w-full sm:w-auto" :disabled="!chosen.length || !draft.subject.trim()" @click="confirm = true">{{ t('org.marketing.review') }}</UiAppButton><span v-if="!chosen.length" class="text-sm text-bad">{{ t('org.marketing.chooseOne') }}</span></div>
    </section>
    <p v-else class="mt-8 flex items-start gap-2 rounded-card bg-tint p-4 text-sm text-mute"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('org.marketing.pick') }}</p>

    <div v-if="confirm && draft" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="ap-h" @click.self="confirm = false">
      <div class="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:rounded-panel sm:p-6">
        <h2 id="ap-h" class="font-display text-2xl font-semibold">{{ t('org.marketing.approveQ') }}</h2>
        <i18n-t keypath="org.marketing.subjectIs" tag="p" scope="global" class="mt-2 text-sm text-mute"><template #subject><strong class="text-ink [overflow-wrap:anywhere]">{{ draft.subject }}</strong></template></i18n-t>
        <ul class="mt-2 list-disc pl-5 text-sm text-mute"><li v-for="s in chosen" :key="s.id">{{ s.label }}</li></ul>
        <p class="mt-3 rounded-card bg-warn-tint p-3 text-sm text-warn">{{ t('org.marketing.bulkNote') }}</p>
        <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="confirm = false">{{ t('common.back') }}</UiAppButton><UiAppButton block @click="approve">{{ t('org.marketing.approveSend') }}</UiAppButton></div>
      </div>
    </div>
  </div>
</template>
