<script setup lang="ts">
import { Download, Plus, RotateCcw, Trash2, X } from 'lucide-vue-next'
import { categories, events } from '~/data/events'

const { t } = useI18n()
useHead(() => ({ title: `${t('privacy.title')} · Lykpass` }))
const p = usePrivacy()
const orders = useOrders()
const newInterest = ref('')
const toast = ref('')
const flash = (m: string) => { toast.value = m; setTimeout(() => (toast.value = ''), 3500) }
const suggested = computed(() => [...categories.map((c) => c.toLowerCase()), 'jazz', 'afrobeats', 'brunch'].filter((i) => !p.value.interests.includes(i)).slice(0, 8))
const add = (i: string) => { const v = i.trim().toLowerCase(); if (v && !p.value.interests.includes(v)) p.value.interests.push(v); newInterest.value = '' }
// Interests are stored in English (they match event text); interestLabel() shows category names in the active language.
const remove = (i: string) => (p.value.interests = p.value.interests.filter((x) => x !== i))
const setPers = (on: boolean) => { p.value.personalization = on; if (!on) flash(t('privacy.toast.persOff')) }
const resetProfile = () => { p.value.interests = []; flash(t('privacy.toast.reset')) }
const exportData = () => {
  const data = { exportedAt: new Date().toISOString(), consent: { personalization: p.value.personalization, reminders: p.value.reminders }, interests: p.value.interests, aiConversations: t('privacy.export.chatNote'), orders: orders.value.map((o) => ({ id: o.id, event: o.eventSlug, tier: o.tierName, status: o.status })) }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = 'lykpass-my-ai-data.json'
  a.click()
  URL.revokeObjectURL(a.href)
}
const capOpts = computed(() => [1, 2, 3, 5].map((n) => ({ value: n, label: t('privacy.reminders.perWeek', { n }) })))
const cap = computed({ get: () => p.value.reminderCap ?? 2, set: (v: number) => (p.value.reminderCap = v) })
/** What reminders would be sent for upcoming tickets, with the weekly cap and quiet hours (10pm to 7am) applied. */
const reminders = computed(() => {
  const out: { id: string; title: string; kind: string; at: Date; moved: boolean }[] = []
  for (const o of orders.value) {
    const e = events.find((x) => x.slug === o.eventSlug)
    if (!e || o.status !== 'paid' || new Date(e.startsAt) < new Date()) continue
    const start = new Date(e.startsAt)
    const add = (kind: string, ms: number) => { let at = new Date(start.getTime() - ms); const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: viewerTimeZone(), hour: '2-digit', hour12: false }).format(at)); let moved = false; if (h >= 22 || h < 7) { moved = true; at = new Date(at.getTime() + (h >= 22 ? 24 - h + 7 : 7 - h) * 3600000) } if (at > new Date()) out.push({ id: `${o.id}-${kind}`, title: e.title, kind, at, moved }) }
    add('day', 86400000); add('hours', 7200000)
    if (e.stream) add('join', e.stream.joinOpensMinutesBefore * 60000)
  }
  out.sort((a, b) => +a.at - +b.at)
  const week = Date.now() + 7 * 86400000
  let inWeek = 0
  return out.map((r) => { const counts = +r.at <= week; if (counts) inWeek++; return { ...r, held: counts && inWeek > cap.value } })
})
const confirmDelete = ref(false)
const deleteAll = () => { p.value = { personalization: false, reminders: false, interests: [], chatRetention: false }; confirmDelete.value = false; flash(t('privacy.toast.deleted')) }
const toggleCls = (on: boolean) => on ? 'bg-brand' : 'bg-line'
</script>

<template>
  <div class="mx-auto max-w-3xl px-5 pt-10 sm:px-8">
    <h1 class="border-b-2 border-ink pb-4 font-display text-4xl font-semibold sm:text-5xl">{{ t('privacy.title') }}</h1>
    <p class="mt-3 text-mute">{{ t('privacy.intro') }}</p>
    <p v-if="toast" class="mt-4 rounded-card bg-ok-tint p-3 text-sm text-ok" role="status">{{ toast }}</p>

    <section class="mt-10 divide-y divide-line border-b border-line" aria-labelledby="consent-h">
      <h2 id="consent-h" class="pb-3 font-display text-3xl font-semibold">{{ t('privacy.consent.title') }}</h2>
      <div class="flex items-start justify-between gap-4 py-5">
        <div class="min-w-0"><p class="font-medium">{{ t('privacy.consent.pers.title') }}</p><p class="mt-1 text-sm text-mute">{{ t('privacy.consent.pers.body') }}</p></div>
        <button type="button" role="switch" :aria-checked="p.personalization" :aria-label="t('privacy.consent.pers.title')" class="relative h-8 w-14 shrink-0 rounded-full transition-colors before:absolute before:-inset-1.5 before:content-['']" :class="toggleCls(p.personalization)" @click="setPers(!p.personalization)"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform" :class="p.personalization ? 'translate-x-6' : ''" /></button>
      </div>
      <div class="flex items-start justify-between gap-4 py-5">
        <div class="min-w-0"><p class="font-medium">{{ t('privacy.consent.rem.title') }}</p><p class="mt-1 text-sm text-mute">{{ t('privacy.consent.rem.body') }}</p></div>
        <button type="button" role="switch" :aria-checked="p.reminders" :aria-label="t('privacy.consent.rem.title')" class="relative h-8 w-14 shrink-0 rounded-full transition-colors before:absolute before:-inset-1.5 before:content-['']" :class="toggleCls(p.reminders)" @click="p.reminders = !p.reminders"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform" :class="p.reminders ? 'translate-x-6' : ''" /></button>
      </div>
    </section>

    <section v-if="p.reminders" class="mt-10" aria-labelledby="rem-h">
      <div class="flex flex-wrap items-center justify-between gap-3"><h2 id="rem-h" class="min-w-0 font-display text-3xl font-semibold [overflow-wrap:anywhere]">{{ t('privacy.reminders.title') }}</h2><div class="w-full sm:w-44"><UiAppSelect v-model="cap" :options="capOpts" :label="t('privacy.reminders.cap')" size="sm" /></div></div>
      <p class="mt-1 text-sm text-mute">{{ t('privacy.reminders.note', { n: cap }) }}</p>
      <ul v-if="reminders.length" class="mt-4 border-y border-line"><li v-for="(r, i) in reminders" :key="r.id" class="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" :class="i ? 'border-t border-line' : ''"><span class="min-w-0"><span class="block font-semibold">{{ r.title }}</span><span class="text-mute">{{ t(`privacy.reminders.kind.${r.kind}`) }} · {{ fmtDate(r.at.toISOString(), { weekday: 'short', day: 'numeric', month: 'short' }) }}, {{ fmtTime(r.at.toISOString()) }}<template v-if="r.moved"> {{ t('privacy.reminders.moved') }}</template></span></span><span v-if="r.held" class="rounded-tag bg-warn-tint px-2.5 py-1 text-xs font-semibold text-warn">{{ t('privacy.reminders.held') }}</span></li></ul>
      <p v-else class="mt-4 rounded-card bg-tint p-4 text-sm text-mute">{{ t('privacy.reminders.empty') }}</p>
    </section>

    <section class="mt-10" aria-labelledby="prof-h">
      <div class="flex flex-wrap items-center justify-between gap-x-3"><h2 id="prof-h" class="min-w-0 font-display text-2xl font-semibold">{{ t('privacy.profile.title') }}</h2>
        <button type="button" class="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-ink underline-offset-4 hover:underline disabled:opacity-40" :disabled="!p.interests.length" @click="resetProfile"><RotateCcw class="h-4 w-4" aria-hidden /> {{ t('privacy.profile.reset') }}</button></div>
      <p v-if="!p.personalization" class="mt-2 text-sm text-mute">{{ t('privacy.profile.offNote') }}</p>
      <ul class="mt-4 flex min-h-10 flex-wrap gap-2">
        <li v-for="i in p.interests" :key="i" class="inline-flex items-center gap-1.5 rounded-tag bg-tint py-1.5 pl-3.5 pr-2 text-sm font-medium max-sm:py-2">{{ interestLabel(i) }}<button type="button" class="relative grid h-6 w-6 place-items-center rounded-full before:absolute before:-inset-2 before:content-[''] hover:bg-tint-2 active:bg-tint-2" :aria-label="t('privacy.profile.removeAria', { name: interestLabel(i) })" @click="remove(i)"><X class="h-3.5 w-3.5" aria-hidden /></button></li>
        <li v-if="!p.interests.length" class="text-sm text-mute">{{ t('privacy.profile.empty') }}</li>
      </ul>
      <form class="mt-4 flex flex-wrap gap-2" @submit.prevent="add(newInterest)">
        <label for="int" class="sr-only">{{ t('privacy.profile.addLabel') }}</label>
        <input id="int" v-model="newInterest" autocomplete="off" enterkeyhint="done" class="min-w-0 flex-1 basis-44 rounded-ctl border border-line bg-surface px-4 py-3 field-draw focus:outline-none sm:px-5" :placeholder="t('privacy.profile.addPlaceholder')" />
        <UiAppButton type="submit" variant="night" class="max-sm:flex-1"><Plus class="h-4 w-4" aria-hidden /> {{ t('privacy.profile.add') }}</UiAppButton>
      </form>
      <ul class="mt-3 flex flex-wrap gap-2"><li v-for="s in suggested" :key="s"><button type="button" class="rounded-tag border border-line px-3 py-1.5 text-sm hover:bg-tint active:bg-tint max-sm:min-h-10" @click="add(s)">+ {{ interestLabel(s) }}</button></li></ul>
    </section>

    <section class="mt-10 rounded-panel bg-tint p-5 sm:p-6" aria-labelledby="data-h">
      <h2 id="data-h" class="font-display text-2xl font-semibold">{{ t('privacy.data.title') }}</h2>
      <p class="mt-2 text-sm text-mute">{{ t('privacy.data.body') }}</p>
      <div class="mt-4 flex flex-wrap gap-2 max-sm:[&>*]:w-full max-sm:[&>*]:whitespace-normal">
        <UiAppButton variant="night" @click="exportData"><Download class="h-4 w-4" aria-hidden /> {{ t('privacy.data.export') }}</UiAppButton>
        <UiAppButton variant="outline" @click="confirmDelete = true"><Trash2 class="h-4 w-4" aria-hidden /> {{ t('privacy.data.delete') }}</UiAppButton>
      </div>
      <div v-if="confirmDelete" class="mt-4 rounded-card bg-surface p-4 ring-1 ring-bad" role="alertdialog">
        <p class="font-semibold">{{ t('privacy.data.confirmTitle') }}</p>
        <p class="mt-1 text-sm text-mute">{{ t('privacy.data.confirmBody') }}</p>
        <div class="mt-3 flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:whitespace-normal"><UiAppButton @click="deleteAll">{{ t('privacy.data.confirmYes') }}</UiAppButton><UiAppButton variant="soft" @click="confirmDelete = false">{{ t('common.cancel') }}</UiAppButton></div>
      </div>
    </section>
  </div>
</template>
