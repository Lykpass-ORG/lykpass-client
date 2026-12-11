<script setup lang="ts">
import { CalendarClock, FileText, Mail, TriangleAlert } from 'lucide-vue-next'
import { MAIL_BODY, MAIL_SUBJECT, hasLink, sendPlan } from '~/composables/useMarketing'
import type { LykEvent } from '~/types'
import type { ApiEmailPreview, ApiMarketingAudience, ApiMarketingDraft, ApiMarketingOverview, ApiMarketingSender, MarketingAudience } from '~/utils/api'

/**
 * Writing an email about one event: a starting point, the words, who gets it, and the real email beside
 * them (made by the API, so what is shown is what is sent). What is typed is kept on this device until
 * the email is approved. Nothing goes out before "Approve and send" in the review.
 */
const props = defineProps<{ event: LykEvent; overview: ApiMarketingOverview }>()
const emit = defineEmits<{ sent: []; sender: [ApiMarketingSender]; changed: [] }>()
const { t, locale, locales } = useI18n()
const api = useMarketingApi()
const toast = useToast()
const { confirm } = useConfirm()
const orgId = useCurrentOrganizerId()

interface Form { locale: string; start: string; subject: string; body: string; audience: MarketingAudience; exclude: boolean }
const codes = computed(() => locales.value.map((l) => l.code as string))
const form = reactive<Form>({ locale: codes.value.includes(props.event.language ?? '') ? props.event.language! : locale.value, start: 'announce', subject: '', body: '', audience: 'ALL', exclude: true })
const languages = computed(() => locales.value.map((l) => ({ value: l.code as string, label: l.name ?? l.code })))

/* Kept on this device, per organizer and event */
const key = `lyk-mkt:${orgId.value}:${props.event.id}`
const forget = () => { try { localStorage.removeItem(key) } catch { /* private mode */ } }
let restored = false
try {
  const kept = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Form> | null
  if (kept && typeof kept.subject === 'string' && typeof kept.body === 'string') {
    Object.assign(form, { ...form, ...kept, locale: codes.value.includes(kept.locale ?? '') ? kept.locale : form.locale })
    restored = true
  }
} catch { /* nothing kept */ }
let done = false
watch(form, (f) => { if (!done && (f.subject || f.body)) try { localStorage.setItem(key, JSON.stringify(f)) } catch { /* private mode */ } })

/* Starting points, written by the API from the event itself, in the email's language */
const drafts = ref<ApiMarketingDraft[]>([])
const draftsFailed = ref(false)
const apply = (d: ApiMarketingDraft) => { form.start = d.key; form.subject = d.subject; form.body = d.body }
/** The words are still exactly one of the starting points (or there are none): replacing them loses nothing. */
const untouched = computed(() => (!form.subject.trim() && !form.body.trim()) || drafts.value.some((d) => d.key === form.start && d.subject === form.subject && d.body === form.body))
let asked = 0
const loadDrafts = async (replace: boolean) => {
  const mine = ++asked
  draftsFailed.value = false
  try {
    const list = await api.drafts(props.event.id, form.locale)
    if (mine !== asked) return
    drafts.value = list
    const d = list.find((x) => x.key === form.start) ?? list[0]
    if (replace && d) apply(d)
  } catch { if (mine === asked) draftsFailed.value = true }
}
void loadDrafts(!restored)
// Text of their own stays as it is in another language; only the button and the small print change then.
watch(() => form.locale, () => { void loadDrafts(untouched.value) }, { flush: 'sync' })
const start = async (d: ApiMarketingDraft) => {
  if (!untouched.value && !(await confirm({ icon: FileText, tone: 'neutral', title: t('mkt.write.replaceTitle'), body: t('mkt.write.replaceBody'), confirmLabel: t('mkt.write.replace') }))) return
  apply(d)
}

/* The words */
const touched = reactive({ subject: false, body: false })
const problem = (v: string, r: { min: number; max: number }) => {
  const n = v.trim().length
  return hasLink(v) ? t('mkt.write.noLinks') : n < r.min ? t('mkt.write.tooShort', { n: r.min }) : n > r.max ? t('mkt.write.tooLong', { n: fmtNumber(r.max) }) : ''
}
const errors = computed(() => ({ subject: problem(form.subject, MAIL_SUBJECT), body: problem(form.body, MAIL_BODY) }))
const shown = (k: 'subject' | 'body') => (touched[k] || hasLink(form[k]) || form[k].length > (k === 'subject' ? MAIL_SUBJECT : MAIL_BODY).max ? errors.value[k] : '')
const valid = computed(() => !errors.value.subject && !errors.value.body)
const content = computed(() => ({ event_id: props.event.id, locale: form.locale, subject: form.subject.trim(), body: form.body.trim() }))
const showProblems = () => {
  touched.subject = touched.body = true
  nextTick(() => document.getElementById(errors.value.subject ? 'mkt-subject' : 'mkt-body')?.focus())
}

/* The email itself */
const preview = ref<ApiEmailPreview | null>(null)
const previewing = ref(false)
const previewFailed = ref(false)
let turn = 0
let timer: ReturnType<typeof setTimeout> | undefined
const loadPreview = async () => {
  if (!valid.value) { previewing.value = false; return }
  const mine = ++turn
  previewing.value = true
  previewFailed.value = false
  try { const p = await api.preview(content.value); if (mine === turn) preview.value = p } catch { if (mine === turn) previewFailed.value = true } finally { if (mine === turn) previewing.value = false }
}
watch([content, () => props.overview.sender], () => { clearTimeout(timer); timer = setTimeout(loadPreview, 600) }, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))

/* Who gets it */
const audiences = ref<ApiMarketingAudience[] | null>(null)
const audiencesFailed = ref(false)
const loadAudiences = async () => { audiencesFailed.value = false; try { audiences.value = await api.audiences(props.event.id) } catch { audiencesFailed.value = true } }
void loadAudiences()
const sizeOf = (a: ApiMarketingAudience) => (form.exclude ? a.without_ticket_holders : a.total)
const audienceLabel = (a: MarketingAudience) => t(`mkt.audience.${a}.label`, { category: categoryLabel(props.event.category) })
const size = computed(() => { const a = audiences.value?.find((x) => x.audience === form.audience); return a ? sizeOf(a) : 0 })
const nobody = computed(() => !!audiences.value && !audiences.value.some((a) => a.total > 0))

/* When it goes out, within the email plan's daily allowance */
const plan = computed(() => sendPlan(size.value, props.overview.sending))
const late = computed(() => plan.value.days > 1 && plan.value.last.getTime() > new Date(props.event.startsAt).getTime())
const planText = computed(() => {
  if (!size.value) return ''
  if (plan.value.days === 1) return t('mkt.plan.today')
  return t('mkt.plan.days', { date: fmtDate(plan.value.last, { weekday: 'long', day: 'numeric', month: 'long' }), n: fmtNumber(props.overview.sending.per_day ?? 0) })
})

/* A test to oneself */
const testing = ref(false)
const test = async () => {
  if (!valid.value) return showProblems()
  if (!(await confirm({ icon: Mail, tone: 'neutral', title: t('mkt.test.title'), body: t('mkt.test.body'), confirmLabel: t('mkt.test.confirm') }))) return
  testing.value = true
  try { toast.push(await api.test(content.value)); emit('changed') } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) } finally { testing.value = false }
}

/* Reviewing and approving. The same email approved again after a lost answer keeps its number, so it is never sent twice. */
const reviewing = ref(false)
const approving = ref(false)
const approveError = ref('')
let request = { of: '', id: '' }
const review = () => {
  if (!valid.value) return showProblems()
  if (!props.overview.sender.complete) {
    const el = document.getElementById('mkt-sender')
    el?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    el?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true })
    return
  }
  const of = JSON.stringify([content.value, form.audience, form.exclude])
  if (request.of !== of) request = { of, id: crypto.randomUUID() }
  approveError.value = ''
  reviewing.value = true
}
const approve = async () => {
  approving.value = true
  approveError.value = ''
  try {
    const r = await api.approve({ ...content.value, request_id: request.id, audience: form.audience, exclude_ticket_holders: form.exclude })
    done = true
    forget()
    reviewing.value = false
    toast.push(r.message)
    emit('sent')
  } catch (e) {
    approveError.value = isApiError(e) && e.message ? e.message : t('auth.err.network')
  } finally { approving.value = false }
}
const inputCls = 'mt-1.5 w-full rounded-card border bg-surface px-4 py-3 text-base field-draw focus:outline-none'
</script>

<template>
  <div class="grid gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_25rem] xl:grid-rows-[auto_1fr]">
    <div class="min-w-0 space-y-9">
      <section aria-labelledby="mkt-words">
        <h2 id="mkt-words" class="font-display text-2xl font-semibold">{{ t('mkt.write.title') }}</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-end">
          <div class="min-w-0">
            <p id="mkt-start" class="text-sm font-medium">{{ t('mkt.write.start') }}</p>
            <p v-if="draftsFailed" class="mt-1.5 text-sm text-bad" role="alert">{{ t('auth.err.network') }} <button type="button" class="font-semibold underline" @click="loadDrafts(untouched)">{{ t('common.retry') }}</button></p>
            <div v-else role="group" aria-labelledby="mkt-start" class="mt-1.5 flex flex-wrap gap-2">
              <button v-for="d in drafts" :key="d.key" type="button" :aria-pressed="form.start === d.key" class="min-h-11 rounded-ctl px-3.5 py-2 text-left text-sm font-medium ring-1 transition-colors" :class="form.start === d.key ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-sep hover:bg-tint'" @click="start(d)">{{ d.label }}</button>
              <template v-if="!drafts.length"><span v-for="i in 3" :key="i" class="skel h-11 w-28 rounded-ctl" /></template>
            </div>
          </div>
          <div class="min-w-0">
            <label for="mkt-lang" class="mb-1.5 block text-sm font-medium">{{ t('mkt.write.language') }}</label>
            <UiAppSelect id="mkt-lang" v-model="form.locale" :options="languages" :label="t('mkt.write.language')" size="sm" />
          </div>
        </div>

        <div class="mt-5">
          <div class="flex items-baseline justify-between gap-3"><label for="mkt-subject" class="text-sm font-medium">{{ t('mkt.write.subject') }}</label><span class="tabular text-xs" :class="form.subject.length > MAIL_SUBJECT.max ? 'text-bad' : 'text-mute'">{{ form.subject.length }} / {{ MAIL_SUBJECT.max }}</span></div>
          <input id="mkt-subject" v-model="form.subject" autocomplete="off" enterkeyhint="done" :aria-invalid="!!shown('subject')" aria-describedby="mkt-subject-n" :class="[inputCls, shown('subject') ? 'border-bad' : 'border-line']" @blur="touched.subject = true">
          <p id="mkt-subject-n" class="mt-1.5 text-sm" :class="shown('subject') ? 'text-bad' : 'text-mute'">{{ shown('subject') || t('mkt.write.subjectHint') }}</p>
        </div>
        <div class="mt-5">
          <div class="flex items-baseline justify-between gap-3"><label for="mkt-body" class="text-sm font-medium">{{ t('mkt.write.body') }}</label><span class="tabular text-xs" :class="form.body.length > MAIL_BODY.max ? 'text-bad' : 'text-mute'">{{ fmtNumber(form.body.length) }} / {{ fmtNumber(MAIL_BODY.max) }}</span></div>
          <textarea id="mkt-body" v-model="form.body" rows="10" :aria-invalid="!!shown('body')" aria-describedby="mkt-body-n" :class="[inputCls, 'resize-y leading-relaxed [@media(max-height:500px)]:max-h-[65dvh]', shown('body') ? 'border-bad' : 'border-line']" @blur="touched.body = true" />
          <p id="mkt-body-n" class="mt-1.5 text-sm" :class="shown('body') ? 'text-bad' : 'text-mute'">{{ shown('body') || t('mkt.write.bodyHint') }}</p>
        </div>
      </section>

      <section aria-labelledby="mkt-who">
        <h2 id="mkt-who" class="font-display text-2xl font-semibold">{{ t('mkt.audience.title') }}</h2>
        <p class="mt-1 text-sm text-mute">{{ t('mkt.audience.note') }}</p>
        <p v-if="audiencesFailed" class="mt-4 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ t('auth.err.network') }} <button type="button" class="font-semibold underline" @click="loadAudiences">{{ t('common.retry') }}</button></p>
        <div v-else-if="!audiences" class="mt-4 space-y-2" aria-busy="true"><div v-for="i in 3" :key="i" class="skel h-16 rounded-card" /></div>
        <OrgMarketingGrow v-else-if="nobody" class="mt-4" />
        <template v-else>
          <fieldset class="mt-4 space-y-2">
            <legend class="sr-only">{{ t('mkt.audience.title') }}</legend>
            <label v-for="a in audiences" :key="a.audience" class="flex min-h-14 cursor-pointer items-center gap-3 rounded-card bg-surface px-4 py-3 ring-1 ring-sep transition-colors hover:bg-tint has-[:checked]:bg-tint has-[:checked]:ring-2 has-[:checked]:ring-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-ink">
              <input v-model="form.audience" type="radio" name="mkt-audience" :value="a.audience" class="h-5 w-5 shrink-0 accent-[var(--brand)]">
              <span class="min-w-0 flex-1"><span class="block font-medium [overflow-wrap:anywhere]">{{ audienceLabel(a.audience) }}</span><span class="block text-sm text-mute">{{ t(`mkt.audience.${a.audience}.hint`) }}</span></span>
              <span class="tabular shrink-0 font-display text-xl font-semibold" :aria-label="t('mkt.audience.people', { n: fmtNumber(sizeOf(a)) }, sizeOf(a))">{{ fmtNumber(sizeOf(a)) }}</span>
            </label>
          </fieldset>
          <label class="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input v-model="form.exclude" type="checkbox" class="h-5 w-5 shrink-0 accent-[var(--brand)]"> <span class="min-w-0">{{ t('mkt.audience.exclude') }}</span></label>
        </template>
      </section>
    </div>

    <aside class="min-w-0 xl:sticky xl:top-20 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start" aria-labelledby="mkt-preview">
      <h2 id="mkt-preview" class="font-display text-2xl font-semibold">{{ t('mkt.preview.title') }}</h2>
      <p class="mt-1 text-sm text-mute">{{ t('mkt.preview.note') }}</p>
      <OrgMarketingPreview :preview="preview" :busy="previewing" :failed="previewFailed" class="mt-4" @retry="loadPreview" />
    </aside>

    <div class="min-w-0 space-y-9">
      <OrgMarketingSender id="mkt-sender" :sender="overview.sender" @saved="emit('sender', $event)" />

      <section aria-labelledby="mkt-send" class="border-t border-sep pt-8">
        <h2 id="mkt-send" class="font-display text-2xl font-semibold">{{ t('mkt.send.title') }}</h2>
        <p v-if="!overview.campaigns_left" class="mt-3 flex items-start gap-2 rounded-card bg-warn-tint p-4 text-sm text-warn" role="status"><CalendarClock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('mkt.send.limit', { n: overview.campaigns_limit, date: overview.next_campaign_at ? fmtDate(overview.next_campaign_at, { weekday: 'long', day: 'numeric', month: 'long' }) : '' }) }}</p>
        <template v-else>
          <p v-if="size" class="mt-3 flex items-start gap-2 text-sm text-mute"><CalendarClock class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> <span class="min-w-0"><strong class="font-semibold text-ink">{{ t('mkt.audience.people', { n: fmtNumber(size) }, size) }}.</strong> {{ planText }}</span></p>
          <p v-if="late" class="mt-3 flex items-start gap-2 rounded-card bg-warn-tint p-4 text-sm text-warn" role="status"><TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('mkt.plan.late') }}</p>
          <p v-if="audiences && !nobody && !size" class="mt-3 text-sm text-mute">{{ t('mkt.send.nobody') }}</p>
          <p v-if="!overview.sender.complete && size" class="mt-3 text-sm text-mute">{{ t('mkt.send.needSender') }}</p>
        </template>
        <div class="mt-5 flex flex-wrap gap-3 max-sm:flex-col max-sm:[&>*]:w-full max-sm:[&>*]:whitespace-normal">
          <UiAppButton size="lg" :disabled="!size || !overview.campaigns_left" @click="review">{{ t('mkt.send.review') }}</UiAppButton>
          <UiAppButton size="lg" variant="outline" :disabled="testing" @click="test">{{ testing ? t('auth.working') : t('mkt.send.test') }}</UiAppButton>
        </div>
        <p class="mt-3 text-sm text-mute">{{ t('mkt.send.nothing', { left: overview.campaigns_left, n: overview.campaigns_limit }) }}</p>
      </section>
    </div>

    <OrgMarketingReview v-model:open="reviewing" :event="event" :subject="content.subject" :sender="overview.sender" :audience="audienceLabel(form.audience)" :size="size" :plan="planText" :late="late" :busy="approving" :error="approveError" @approve="approve" />
  </div>
</template>
