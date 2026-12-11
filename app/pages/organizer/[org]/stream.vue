<script setup lang="ts">
import { CalendarClock, Link2, Link2Off, Radio } from 'lucide-vue-next'
import type { LykEvent } from '~/types'
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
const orgPath = useOrgPath()
useHead(() => ({ title: `${t('org.nav.stream')} · Lykpass` }))
const org = useOrganizer()
const { slug, ev, pick, status: chosen, retry: retryChosen } = useChosenEvent({ online: true })
const sourceOptions = computed(() => [{ value: 'lykluk' as const, label: 'Lykluk Live', hint: t('org.stream.src.lyklukHint') }, { value: 'external' as const, label: t('org.stream.src.external'), hint: t('org.stream.src.externalHint') }])
const consent = ref(false)
const showLink = ref(false)
const s = (slug: string, e: LykEvent) => (org.value.streams[slug] ??= streamDefaults(e))
const link = () => { org.value.lyklukLinked = true; showLink.value = false; consent.value = false }
const unlink = () => { org.value.lyklukLinked = false; for (const k in org.value.streams) org.value.streams[k]!.scheduled = false }
const inputCls = 'mt-1.5 w-full min-w-0 rounded-card border border-line bg-paper px-3 py-2.5 text-base field-draw focus:outline-none sm:text-sm'
const badLink = (v: string) => !!v && !/^https:\/\//.test(v)
</script>

<template>
  <div class="max-w-3xl">
    <h1 class="font-display text-3xl font-semibold sm:text-4xl">{{ t('org.nav.stream') }}</h1>
    <p class="mt-1 text-mute">{{ t('org.stream.intro') }}</p>

    <section class="mt-6 flex flex-col gap-4 rounded-panel p-4 ring-1 sm:mt-8 sm:flex-row sm:items-center sm:justify-between sm:p-6" :class="org.lyklukLinked ? 'bg-ok-tint ring-ok/30' : 'bg-tint ring-line'" aria-labelledby="ly">
      <div class="min-w-0"><h2 id="ly" class="flex items-center gap-2 font-display text-xl font-semibold"><component :is="org.lyklukLinked ? Link2 : Link2Off" class="h-5 w-5 shrink-0" aria-hidden /> {{ t('org.stream.account') }}</h2>
        <p class="mt-1 text-sm text-mute">{{ org.lyklukLinked ? t('org.stream.linked') : t('org.stream.notLinked') }}</p></div>
      <UiAppButton v-if="!org.lyklukLinked" class="w-full shrink-0 sm:w-auto" @click="showLink = true">{{ t('org.stream.linkButton') }}</UiAppButton>
      <UiAppButton v-else variant="outline" class="w-full shrink-0 sm:w-auto" @click="unlink">{{ t('org.stream.unlink') }}</UiAppButton>
    </section>

    <p v-if="chosen === 'empty'" class="mt-8 rounded-card bg-tint p-6 text-mute"><i18n-t keypath="org.stream.none" scope="global"><template #link><NuxtLink :to="orgPath('/organizer/new')" class="font-medium text-brand-ink underline underline-offset-4">{{ t('org.stream.noneLink') }}</NuxtLink></template></i18n-t></p>
    <div v-else-if="chosen === 'error'" class="mt-8 rounded-card bg-surface p-8 text-center ring-1 ring-sep" role="alert">
      <p class="font-display text-xl font-semibold">{{ t('auth.err.network') }}</p>
      <UiAppButton variant="soft" class="mt-4" @click="retryChosen">{{ t('common.retry') }}</UiAppButton>
    </div>

    <template v-else>
      <div class="mt-6 sm:mt-8">
        <label for="sev" class="mb-1.5 block text-sm font-medium">{{ t('org.attendees.event') }}</label>
        <OrgEventPicker id="sev" v-model="slug" :selected="ev" online :label="t('org.attendees.event')" @pick="pick" />
      </div>

      <section v-if="ev" :key="ev.id" class="mt-4 rounded-card bg-surface p-4 ring-1 ring-sep sm:p-6" aria-labelledby="st-h">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 id="st-h" class="font-display text-xl font-semibold">{{ t('org.stream.settings') }}</h2>
            <p class="mt-1 flex items-start gap-1.5 text-sm text-mute"><CalendarClock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span class="min-w-0">{{ fmtDate(ev.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }, ev.timezone) }} · {{ fmtTime(ev.startsAt, ev.timezone) }}–{{ fmtTime(ev.endsAt, ev.timezone) }} {{ zoneLabel(ev.timezone, ev.startsAt) }}</span></p>
          </div>
          <UiStatusBadge :status="shownStatus(ev)" class="shrink-0" />
        </div>

        <div class="mt-5 grid gap-4 sm:grid-cols-2">
          <div class="min-w-0"><label :for="`src-${ev.id}`" class="block text-xs font-medium text-mute">{{ t('org.stream.f.source') }}</label>
            <UiAppSelect :id="`src-${ev.id}`" v-model="s(ev.slug, ev).source" :options="sourceOptions" :label="t('org.stream.f.source')" size="sm" class="mt-1.5" /></div>
          <div class="min-w-0"><label :for="`fb-${ev.id}`" class="block text-xs font-medium text-mute">{{ t('org.stream.f.fallback') }}</label>
            <input :id="`fb-${ev.id}`" v-model.trim="s(ev.slug, ev).fallbackLink" :class="[inputCls, badLink(s(ev.slug, ev).fallbackLink) ? 'border-bad' : '']" type="url" inputmode="url" autocapitalize="off" autocomplete="off" :spellcheck="false" :placeholder="t('org.stream.f.fallbackPlaceholder')" :aria-invalid="badLink(s(ev.slug, ev).fallbackLink) || undefined" :aria-describedby="badLink(s(ev.slug, ev).fallbackLink) ? `fbe-${ev.id}` : undefined" />
            <p v-if="badLink(s(ev.slug, ev).fallbackLink)" :id="`fbe-${ev.id}`" class="mt-1 text-xs text-bad">{{ t('org.stream.f.https') }}</p></div>
        </div>
        <!-- Three short numbers: one per row on a phone, side by side from tablets up with the boxes lined up. -->
        <div class="mt-4 grid gap-4 sm:grid-cols-3">
          <div class="flex min-w-0 flex-col"><label :for="`jo-${ev.id}`" class="block text-xs font-medium text-mute">{{ t('org.stream.f.joinOpens') }}</label><input :id="`jo-${ev.id}`" v-model.number="s(ev.slug, ev).joinOpens" type="number" inputmode="numeric" min="0" :class="[inputCls, 'sm:mt-auto']" /></div>
          <div class="flex min-w-0 flex-col"><label :for="`rp-${ev.id}`" class="block text-xs font-medium text-mute">{{ t('org.stream.f.replay') }}</label><input :id="`rp-${ev.id}`" v-model.number="s(ev.slug, ev).replayDays" type="number" inputmode="numeric" min="0" :class="[inputCls, 'sm:mt-auto']" /></div>
          <div class="flex min-w-0 flex-col"><label :for="`sl-${ev.id}`" class="block text-xs font-medium text-mute">{{ t('org.stream.f.sessions') }}</label><input :id="`sl-${ev.id}`" v-model.number="s(ev.slug, ev).sessionLimit" type="number" inputmode="numeric" min="1" :class="[inputCls, 'sm:mt-auto']" /></div>
        </div>

        <div class="mt-5 flex flex-col gap-3 rounded-card bg-night p-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0"><p class="flex items-center gap-2 font-semibold"><Radio class="h-4 w-4 shrink-0 text-brand" aria-hidden /> {{ s(ev.slug, ev).scheduled ? t('org.stream.scheduled') : t('org.stream.notScheduled') }}</p>
            <p class="mt-0.5 text-xs text-mute-on-ink">{{ t('org.stream.health') }}</p></div>
          <UiAppButton v-if="s(ev.slug, ev).source === 'lykluk'" class="w-full shrink-0 whitespace-normal sm:w-auto sm:whitespace-nowrap" :disabled="!org.lyklukLinked || s(ev.slug, ev).scheduled" @click="s(ev.slug, ev).scheduled = true">{{ s(ev.slug, ev).scheduled ? t('org.stream.scheduledShort') : org.lyklukLinked ? t('org.stream.schedule') : t('org.stream.linkFirst') }}</UiAppButton>
          <span v-else class="shrink-0 text-sm text-mute-on-ink">{{ t('org.stream.usingExternal') }}</span>
        </div>
        <p class="mt-3 text-xs text-mute">{{ t('org.stream.gifts') }}</p>
      </section>
    </template>

    <div v-if="showLink" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="lk-h" @click.self="showLink = false">
      <div class="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:rounded-panel sm:p-6">
        <h2 id="lk-h" class="font-display text-2xl font-semibold">{{ t('org.stream.dlgTitle') }}</h2>
        <p class="mt-2 text-sm text-mute">{{ t('org.stream.dlgText') }}</p>
        <label class="mt-2 flex items-start gap-3 py-2 text-sm"><input v-model="consent" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" /> {{ t('org.stream.consent') }}</label>
        <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="showLink = false">{{ t('common.cancel') }}</UiAppButton><UiAppButton block :disabled="!consent" @click="link">{{ t('org.stream.linkAccount') }}</UiAppButton></div>
      </div>
    </div>
  </div>
</template>
