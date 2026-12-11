<script setup lang="ts">
import { Link2, Link2Off, Radio } from 'lucide-vue-next'
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
const orgPath = useOrgPath()
useHead(() => ({ title: `${t('org.nav.stream')} · Lykpass` }))
const org = useOrganizer()
const list = usePublicOrgEvents()
const online = computed(() => list.value.filter((e) => e.format !== 'in-person'))
const paged = usePaged(online, 5)
const sourceOptions = computed(() => [{ value: 'lykluk' as const, label: 'Lykluk Live', hint: t('org.stream.src.lyklukHint') }, { value: 'external' as const, label: t('org.stream.src.external'), hint: t('org.stream.src.externalHint') }])
const consent = ref(false)
const showLink = ref(false)
const s = (slug: string, e: (typeof list.value)[number]) => (org.value.streams[slug] ??= streamDefaults(e))
const link = () => { org.value.lyklukLinked = true; showLink.value = false; consent.value = false }
const unlink = () => { org.value.lyklukLinked = false; for (const k in org.value.streams) org.value.streams[k]!.scheduled = false }
const inputCls = 'mt-1 w-full min-w-0 rounded-card border border-line bg-paper px-3 py-2.5 text-base field-draw focus:outline-none sm:text-sm'
</script>

<template>
  <div>
    <h1 class="font-display text-4xl font-semibold">{{ t('org.nav.stream') }}</h1>
    <p class="mt-1 max-w-2xl text-mute">{{ t('org.stream.intro') }}</p>

    <section class="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-panel p-5 ring-1 sm:p-6" :class="org.lyklukLinked ? 'bg-ok-tint ring-ok/30' : 'bg-tint ring-line'" aria-labelledby="ly">
      <div class="min-w-0"><h2 id="ly" class="flex items-center gap-2 font-display text-xl font-semibold"><component :is="org.lyklukLinked ? Link2 : Link2Off" class="h-5 w-5 shrink-0" aria-hidden /> {{ t('org.stream.account') }}</h2>
        <p class="mt-1 text-sm text-mute">{{ org.lyklukLinked ? t('org.stream.linked') : t('org.stream.notLinked') }}</p></div>
      <UiAppButton v-if="!org.lyklukLinked" class="w-full sm:w-auto" @click="showLink = true">{{ t('org.stream.linkButton') }}</UiAppButton>
      <UiAppButton v-else variant="outline" class="w-full sm:w-auto" @click="unlink">{{ t('org.stream.unlink') }}</UiAppButton>
    </section>

    <p v-if="!online.length" class="mt-8 rounded-card bg-tint p-6 text-mute"><i18n-t keypath="org.stream.none" scope="global"><template #link><NuxtLink :to="orgPath('/organizer/new')" class="font-medium text-brand-ink underline underline-offset-4">{{ t('org.stream.noneLink') }}</NuxtLink></template></i18n-t></p>

    <ul id="stream-list" class="mt-8 scroll-mt-24 space-y-6">
      <li v-for="e in paged.rows.value" :key="e.id" class="rounded-card bg-surface ring-1 ring-sep p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0"><p class="font-display text-xl font-semibold [overflow-wrap:anywhere]">{{ e.title }}</p><p class="text-sm text-mute">{{ fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }, e.timezone) }} · {{ fmtTime(e.startsAt, e.timezone) }}–{{ fmtTime(e.endsAt, e.timezone) }} {{ zoneLabel(e.timezone, e.startsAt) }}</p></div>
          <UiStatusBadge :status="shownStatus(e)" />
        </div>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <div><label :for="`src-${e.id}`" class="text-xs font-medium text-mute">{{ t('org.stream.f.source') }}</label>
            <UiAppSelect :id="`src-${e.id}`" v-model="s(e.slug, e).source" :options="sourceOptions" :label="t('org.stream.f.source')" size="sm" class="mt-1" /></div>
          <div><label :for="`fb-${e.id}`" class="text-xs font-medium text-mute">{{ t('org.stream.f.fallback') }}</label>
            <input :id="`fb-${e.id}`" v-model="s(e.slug, e).fallbackLink" :class="[inputCls, s(e.slug, e).fallbackLink && !/^https:\/\//.test(s(e.slug, e).fallbackLink) ? 'border-bad' : '']" type="url" inputmode="url" autocapitalize="off" autocomplete="off" :spellcheck="false" :placeholder="t('org.stream.f.fallbackPlaceholder')" /><p v-if="s(e.slug, e).fallbackLink && !/^https:\/\//.test(s(e.slug, e).fallbackLink)" class="mt-1 text-xs text-bad">{{ t('org.stream.f.https') }}</p></div>
          <div><label :for="`jo-${e.id}`" class="text-xs font-medium text-mute">{{ t('org.stream.f.joinOpens') }}</label><input :id="`jo-${e.id}`" v-model.number="s(e.slug, e).joinOpens" type="number" inputmode="numeric" min="0" :class="inputCls" /></div>
          <div><label :for="`rp-${e.id}`" class="text-xs font-medium text-mute">{{ t('org.stream.f.replay') }}</label><input :id="`rp-${e.id}`" v-model.number="s(e.slug, e).replayDays" type="number" inputmode="numeric" min="0" :class="inputCls" /></div>
          <div><label :for="`sl-${e.id}`" class="text-xs font-medium text-mute">{{ t('org.stream.f.sessions') }}</label><input :id="`sl-${e.id}`" v-model.number="s(e.slug, e).sessionLimit" type="number" inputmode="numeric" min="1" :class="inputCls" /></div>
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card bg-night p-4 text-white">
          <div class="min-w-0"><p class="flex items-center gap-2 font-semibold"><Radio class="h-4 w-4 shrink-0 text-brand" aria-hidden /> {{ s(e.slug, e).scheduled ? t('org.stream.scheduled') : t('org.stream.notScheduled') }}</p>
            <p class="text-xs text-mute-on-ink">{{ t('org.stream.health') }}</p></div>
          <UiAppButton v-if="s(e.slug, e).source === 'lykluk'" class="max-sm:w-full max-sm:whitespace-normal" :disabled="!org.lyklukLinked || s(e.slug, e).scheduled" @click="s(e.slug, e).scheduled = true">{{ s(e.slug, e).scheduled ? t('org.stream.scheduledShort') : org.lyklukLinked ? t('org.stream.schedule') : t('org.stream.linkFirst') }}</UiAppButton>
          <span v-else class="text-sm text-mute-on-ink">{{ t('org.stream.usingExternal') }}</span>
        </div>
        <p class="mt-3 text-xs text-mute">{{ t('org.stream.gifts') }}</p>
      </li>
    </ul>
    <UiPager v-model="paged.page.value" :total="paged.total.value" :per-page="paged.perPage" scroll-to="stream-list" />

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
