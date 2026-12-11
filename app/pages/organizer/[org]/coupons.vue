<script setup lang="ts">
import { CirclePause, CirclePlay, Pencil, Plus, Search, Share2, TicketPercent, Trash2, X } from 'lucide-vue-next'
import type { ApiCoupon, ApiCouponState } from '~/utils/api'

/*
 * The organizer's coupons: make one, share it, see what it did, pause or end it. The API searches, filters
 * and pages the list and works out each coupon's state. Making one ends on the share panel, because a
 * code nobody has is no use.
 */
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('coupons.title')} · Lykpass` }))
const route = useRoute()
const router = useRouter()
const api = useCoupons()
const toast = useToast()
const { confirm } = useConfirm()
const { can } = useOrgRole()
const orgId = useCurrentOrganizerId()
const allowed = computed(() => can('marketing.manage'))
const termsOf = useCouponTerms()

const PER_PAGE = 10
const state = ref<ApiCouponState | ''>(COUPON_STATES.find((s) => s === route.query.state) ?? '')
const q = ref('')
const list = useCursorPages<ApiCoupon>((cursor) => api.list({ state: state.value, q: q.value, limit: PER_PAGE }, cursor))
const rows = computed(() => list.items.value ?? [])
/** Nothing at all yet, as opposed to nothing for these filters. */
const none = computed(() => !!list.items.value && !rows.value.length && !state.value && !q.value.trim())
let typing: ReturnType<typeof setTimeout> | undefined
watch(q, () => { clearTimeout(typing); typing = setTimeout(() => void list.load(), 300) })
onBeforeUnmount(() => clearTimeout(typing))
watch(state, (s) => { void router.replace({ query: { ...route.query, state: s || undefined } }); void list.load() })

/* One panel at a time: the form, the share panel or who used it. */
type Panel = { kind: 'form' | 'share' | 'uses'; coupon: ApiCoupon | null }
const panel = ref<Panel | null>(null)
// What the panel showed last, so its text doesn't vanish while it slides away.
const shown = ref<Panel | null>(null)
watch(panel, (p) => { if (p) shown.value = p })
const open = computed({ get: () => !!panel.value, set: (v) => { if (!v) panel.value = null } })
const show = (kind: Panel['kind'], coupon: ApiCoupon | null = null) => { panel.value = { kind, coupon } }
watch([orgId, allowed], () => { panel.value = null; if (orgId.value && allowed.value) void list.load() }, { immediate: true })
const saving = ref(false)
const heading = computed(() => {
  const p = shown.value
  if (!p) return { title: '', sub: '' }
  if (p.kind === 'form') return p.coupon ? { title: t('coupons.form.editTitle'), sub: p.coupon.code } : { title: t('coupons.form.newTitle'), sub: t('coupons.form.newSub') }
  if (p.kind === 'share') return { title: t('coupons.share.title'), sub: t('coupons.share.sub') }
  return { title: t('coupons.uses.title'), sub: p.coupon?.code ?? '' }
})
const saved = (coupon: ApiCoupon, message: string) => {
  const made = !panel.value?.coupon
  toast.push(message)
  if (made) { show('share', coupon); void list.load({ quiet: true }) } else { panel.value = null; void list.refresh() }
}

const busy = ref('')
const failed = (e: unknown) => toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
const toggle = async (c: ApiCoupon) => {
  if (busy.value) return
  const k = c.active ? 'pause' : 'resume'
  if (!(await confirm({ icon: c.active ? CirclePause : CirclePlay, title: t(`coupons.${k}.title`, { code: c.code }), body: t(`coupons.${k}.body`), confirmLabel: t(`coupons.${k}.action`) }))) return
  busy.value = c.id
  try { const res = await api.update(c.id, { active: !c.active }); toast.push(res.message); await list.refresh() } catch (e) { failed(e) } finally { busy.value = '' }
}
const remove = async (c: ApiCoupon) => {
  if (busy.value) return
  if (!(await confirm({ icon: Trash2, tone: 'bad', title: t('coupons.delete.title', { code: c.code }), body: t('coupons.delete.body'), confirmLabel: t('coupons.delete.action') }))) return
  busy.value = c.id
  try { const res = await api.remove(c.id); toast.push(res.message); await list.refresh() } catch (e) { failed(e) } finally { busy.value = '' }
}
const left = (c: ApiCoupon) => (c.max_uses ? Math.min(100, Math.round((c.uses / c.max_uses) * 100)) : 0)
const chip = 'inline-flex shrink-0 items-center rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition-colors'
const act = 'inline-flex min-h-10 items-center gap-1.5 rounded-ctl px-3 text-sm font-semibold transition-colors hover:bg-tint active:bg-tint disabled:opacity-50'
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h2 class="font-display text-3xl font-semibold">{{ t('coupons.title') }}</h2>
        <p class="mt-1 max-w-2xl text-mute">{{ t('coupons.intro') }}</p>
      </div>
      <UiAppButton v-if="allowed && !none" class="w-full sm:w-auto" @click="show('form')"><Plus class="h-4 w-4" aria-hidden /> {{ t('coupons.new') }}</UiAppButton>
    </header>

    <section v-if="!allowed" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-mute"><TicketPercent class="h-5 w-5" aria-hidden /></span>
      <h3 class="mt-3 font-display text-lg font-semibold">{{ t('coupons.notAllowed') }}</h3>
    </section>

    <template v-else>
      <section v-if="!none" class="space-y-3" :aria-label="t('coupons.filter')">
        <div class="relative">
          <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
          <label for="cp-q" class="sr-only">{{ t('coupons.search') }}</label>
          <input id="cp-q" v-model="q" type="search" autocomplete="off" autocapitalize="off" enterkeyhint="search" maxlength="80" :placeholder="t('coupons.search')" class="field-bare w-full rounded-card bg-surface py-3 pl-10 pr-11 ring-1 ring-sep [&::-webkit-search-cancel-button]:hidden" />
          <button v-if="q" type="button" class="absolute right-0.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full hover:bg-tint" :aria-label="t('org.attendees.clearSearch')" @click="q = ''"><X class="h-4 w-4" aria-hidden /></button>
        </div>
        <UiScrollRow class="-mx-1 flex gap-2 px-1 py-0.5" role="radiogroup" :aria-label="t('coupons.filter')">
          <button v-for="s in (['', ...COUPON_STATES] as const)" :key="s" type="button" role="radio" :aria-checked="state === s" :class="[chip, state === s ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-sep hover:bg-tint']" @click="state = s">{{ s ? t(`coupons.state.${s}`) : t('coupons.all') }}</button>
        </UiScrollRow>
      </section>

      <div v-if="list.failed.value" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ t('coupons.loadFailed') }} <button type="button" class="font-semibold underline" @click="list.load()">{{ t('common.retry') }}</button></div>
      <div v-else-if="!list.items.value" class="space-y-3" aria-busy="true" :aria-label="t('common.loading')"><div class="skel h-40 rounded-card" /><div class="skel h-40 rounded-card" /></div>

      <section v-else-if="none" class="rounded-panel bg-surface px-5 py-12 text-center ring-1 ring-sep sm:px-8">
        <BrandBoris :size="72" class="mx-auto" />
        <h3 class="mt-4 font-display text-2xl font-semibold">{{ t('coupons.empty.title') }}</h3>
        <p class="mx-auto mt-2 max-w-md text-mute">{{ t('coupons.empty.body') }}</p>
        <UiAppButton size="lg" class="mt-6 max-sm:w-full" @click="show('form')"><Plus class="h-4 w-4" aria-hidden /> {{ t('coupons.new') }}</UiAppButton>
      </section>
      <p v-else-if="!rows.length" class="py-12 text-center text-mute">{{ t('coupons.noMatch') }}</p>

      <ul v-else id="coupon-list" class="scroll-mt-24 space-y-3">
        <li v-for="c in rows" :key="c.id" class="rounded-card bg-surface ring-1 ring-sep" :class="busy === c.id ? 'opacity-60' : ''">
          <div class="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:p-5">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <p class="min-w-0 font-mono text-lg font-semibold tracking-wide [overflow-wrap:anywhere]">{{ c.code }}</p>
                <span class="rounded-tag px-2 py-0.5 text-xs font-semibold" :class="COUPON_TONE[c.state]">{{ t(`coupons.state.${c.state}`) }}</span>
              </div>
              <p class="mt-1 font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{{ c.deal }}</p>
              <p class="mt-1 text-sm text-mute [overflow-wrap:anywhere]">{{ termsOf(c).join(' · ') }}</p>
              <p v-if="c.note" class="mt-1 text-sm [overflow-wrap:anywhere]">{{ c.note }}</p>
            </div>
            <div class="min-w-0 sm:border-l sm:border-dashed sm:border-line sm:pl-6">
              <p class="text-sm text-mute"><span class="tabular font-display text-2xl font-semibold text-ink">{{ fmtNumber(c.uses) }}</span> {{ c.max_uses ? t('coupons.usedOf', { max: fmtNumber(c.max_uses) }) : t('coupons.used', c.uses) }}</p>
              <div v-if="c.max_uses" class="mt-2 h-1.5 overflow-hidden rounded-tag bg-sep" aria-hidden="true"><div class="h-full bg-ok" :style="{ width: `${left(c)}%` }" /></div>
              <p v-for="x in c.totals" :key="x.currency" class="mt-1.5 text-sm text-mute [overflow-wrap:anywhere]">{{ t('coupons.earned', { sales: money(x.sales, x.currency), discount: money(x.discount, x.currency) }) }}</p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1 border-t border-sep px-2 py-1.5 sm:px-3">
            <button type="button" :class="[act, 'text-brand-ink']" aria-haspopup="dialog" @click="show('share', c)"><Share2 class="h-4 w-4" aria-hidden /> {{ t('coupons.share.action') }}</button>
            <button v-if="c.locked" type="button" :class="act" aria-haspopup="dialog" @click="show('uses', c)"><TicketPercent class="h-4 w-4" aria-hidden /> {{ t('coupons.uses.action') }}</button>
            <button type="button" :class="act" aria-haspopup="dialog" :disabled="!!busy" @click="show('form', c)"><Pencil class="h-4 w-4" aria-hidden /> {{ t('coupons.edit') }}</button>
            <button v-if="c.state !== 'ENDED'" type="button" :class="act" :disabled="!!busy" @click="toggle(c)"><component :is="c.active ? CirclePause : CirclePlay" class="h-4 w-4" aria-hidden /> {{ t(`coupons.${c.active ? 'pause' : 'resume'}.action`) }}</button>
            <button type="button" class="ml-auto grid h-10 w-10 place-items-center rounded-full text-mute transition-colors hover:bg-bad-tint hover:text-bad disabled:opacity-50" :disabled="!!busy" :aria-label="t('coupons.delete.title', { code: c.code })" @click="remove(c)"><Trash2 class="h-4 w-4" aria-hidden /></button>
          </div>
        </li>
      </ul>
      <UiPager :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="rows.length" :busy="list.turning.value" scroll-to="coupon-list" @update:model-value="list.go" />
    </template>

    <OrgSideSheet v-model:open="open" :title="heading.title" :sub="heading.sub" :busy="saving">
      <OrgCouponForm v-if="shown?.kind === 'form'" :key="shown.coupon?.id ?? 'new'" v-model:busy="saving" :coupon="shown.coupon" @saved="saved" @cancel="open = false" />
      <OrgCouponShare v-else-if="shown?.kind === 'share' && shown.coupon" :key="shown.coupon.id" :coupon="shown.coupon" />
      <OrgCouponUses v-else-if="shown?.kind === 'uses' && shown.coupon" :key="shown.coupon.id" :coupon="shown.coupon" />
    </OrgSideSheet>
  </div>
</template>
