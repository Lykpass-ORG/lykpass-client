<script setup lang="ts">
import { ChartColumn, MessageSquareText, RotateCw } from 'lucide-vue-next'
import type { ApiHelpArticleStats, HelpReason } from '~/utils/api'

/*
 * Admins only: how helpful each article is, from readers' answers to "Did this help?". The API ranks
 * them (the ones that most need work first) and refuses these calls for anyone else.
 */
const emit = defineEmits<{ open: [key: string] }>()
const { t } = useI18n()
const admin = useHelpAdmin()
defineExpose({ byKey: admin.byKey, reload: () => Promise.all([admin.loadStats(), admin.loadFeedback()]) })
onMounted(() => { admin.loadStats(); admin.loadFeedback() })

const pct = (s: ApiHelpArticleStats) => (s.helpful_rate === null ? null : Math.round(s.helpful_rate * 100))
const topReasons = (s: ApiHelpArticleStats) => (Object.entries(s.reasons) as [HelpReason, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
const totals = computed(() => (admin.stats.value ?? []).reduce((acc, s) => ({ yes: acc.yes + s.helpful, no: acc.no + s.not_helpful }), { yes: 0, no: 0 }))
const overall = computed(() => { const n = totals.value.yes + totals.value.no; return n ? Math.round((totals.value.yes / n) * 100) : null })
</script>

<template>
  <section class="mt-12 rounded-panel bg-surface p-5 ring-1 ring-line sm:p-6" aria-labelledby="help-admin-h">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 id="help-admin-h" class="flex flex-wrap items-center gap-2 font-display text-2xl font-semibold"><ChartColumn class="h-5 w-5 text-mute" aria-hidden /> {{ t('support.admin.title') }} <span class="rounded-tag bg-warn-tint px-2 py-0.5 font-sans text-xs font-semibold text-warn">{{ t('support.admin.badge') }}</span></h2>
        <p class="mt-1 max-w-prose text-sm text-mute">{{ t('support.admin.body') }}</p>
      </div>
      <button type="button" class="inline-flex items-center gap-1.5 rounded-tag bg-tint px-3 py-1.5 text-sm font-semibold hover:bg-tint-2 disabled:opacity-60" :disabled="admin.loading.value" @click="admin.loadStats(); admin.loadFeedback()"><RotateCw class="h-3.5 w-3.5" :class="admin.loading.value ? 'animate-spin' : ''" aria-hidden /> {{ t('support.admin.refresh') }}</button>
    </div>

    <p v-if="admin.failed.value && !admin.stats.value" class="mt-4 text-sm text-bad" role="alert">{{ t('support.admin.failed') }}</p>
    <template v-else-if="admin.stats.value">
      <p class="mt-4 text-sm">{{ overall === null ? t('support.admin.noVotesAtAll') : t('support.admin.overall', { rate: overall, yes: totals.yes, no: totals.no }) }}</p>
      <ul class="mt-3 divide-y divide-line border-y border-line">
        <li v-for="s in admin.stats.value" :key="s.key" class="py-3">
          <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <button type="button" class="min-w-0 text-left font-medium hover:text-brand-ink disabled:hover:text-inherit" :disabled="!s.is_active" @click="emit('open', s.key)">{{ s.question }}</button>
            <span class="flex shrink-0 flex-wrap items-center gap-2 text-xs">
              <span v-if="s.needs_attention" class="rounded-tag bg-bad-tint px-2 py-0.5 font-semibold text-bad">{{ t('support.admin.needsWork') }}</span>
              <span v-if="!s.is_active" class="rounded-tag bg-tint px-2 py-0.5 font-semibold text-mute">{{ t('support.admin.hidden') }}</span>
              <span class="tabular-nums text-mute">{{ s.votes ? t('support.admin.counts', { yes: s.helpful, no: s.not_helpful }) : t('support.admin.noVotes') }}</span>
            </span>
          </div>
          <div v-if="s.votes" class="mt-2 flex items-center gap-3">
            <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-bad-tint" role="img" :aria-label="t('support.admin.rate', { rate: pct(s) })"><div class="h-full rounded-full bg-ok" :style="{ width: `${pct(s)}%` }" /></div>
            <span class="w-24 shrink-0 text-right text-xs tabular-nums text-mute">{{ t('support.admin.rate', { rate: pct(s) }) }}</span>
          </div>
          <p v-if="topReasons(s).length" class="mt-1.5 text-xs text-mute">{{ t('support.admin.why') }} {{ topReasons(s).map(([r, n]) => `${t(`support.helpful.reasons.${r}`)} (${n})`).join(' · ') }}</p>
        </li>
      </ul>

      <h3 class="mt-6 flex items-center gap-2 font-sans text-base font-semibold"><MessageSquareText class="h-4 w-4 text-mute" aria-hidden /> {{ t('support.admin.comments') }}</h3>
      <p v-if="!admin.feedback.value.length" class="mt-2 text-sm text-mute">{{ t('support.admin.noComments') }}</p>
      <ul v-else class="mt-2 space-y-3">
        <li v-for="f in admin.feedback.value" :key="`${f.article}-${f.updated_at}`" class="rounded-card bg-tint p-3 text-sm">
          <p class="whitespace-pre-line break-words">{{ f.comment }}</p>
          <p class="mt-1.5 text-xs text-mute">
            <button type="button" class="font-medium underline-offset-4 hover:underline" @click="emit('open', f.article)">{{ f.question ?? f.article }}</button>
            · <span v-if="f.reason">{{ t(`support.helpful.reasons.${f.reason}`) }} · </span>{{ f.signed_in ? t('support.admin.signedIn') : t('support.admin.visitor') }} · {{ f.locale.toUpperCase() }} · {{ fmtDate(f.updated_at, { day: 'numeric', month: 'short', year: 'numeric' }) }}
          </p>
        </li>
      </ul>
      <button v-if="admin.hasMore.value" type="button" class="mt-3 text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="admin.loadFeedback(true)">{{ t('support.admin.more') }}</button>
    </template>
    <div v-else class="mt-4 space-y-3" aria-hidden="true"><div v-for="i in 4" :key="i" class="h-10 animate-pulse rounded-card bg-tint" /></div>
  </section>
</template>
