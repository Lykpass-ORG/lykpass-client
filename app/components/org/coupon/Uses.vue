<script setup lang="ts">
import type { ApiCoupon, ApiCouponUse } from '~/utils/api'
/** Who used a coupon: the paid orders, newest first, refunded ones too, with what each was given. */
const props = defineProps<{ coupon: ApiCoupon }>()
const { t } = useI18n()
const api = useCoupons()
const rows = ref<ApiCouponUse[] | null>(null)
const next = ref<string | null>(null)
const loading = ref(false)
const failed = ref(false)
const load = async (more = false) => {
  loading.value = true
  failed.value = false
  try {
    const page = await api.uses(props.coupon.id, more ? next.value : null)
    rows.value = more ? [...(rows.value ?? []), ...page.items] : page.items
    next.value = page.next
  } catch { failed.value = true } finally { loading.value = false }
}
onMounted(() => load())
</script>

<template>
  <div class="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
    <dl v-for="x in coupon.totals" :key="x.currency" class="grid grid-cols-3 gap-2 text-center">
      <div class="min-w-0 rounded-card bg-grp px-2 py-2.5"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('coupons.uses.tickets') }}</dt><dd class="tabular font-display text-xl font-semibold">{{ fmtNumber(x.tickets) }}</dd></div>
      <div class="min-w-0 rounded-card bg-grp px-2 py-2.5"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('coupons.uses.given') }}</dt><dd class="tabular font-display text-xl font-semibold [overflow-wrap:anywhere]">{{ money(x.discount, x.currency) }}</dd></div>
      <div class="min-w-0 rounded-card bg-grp px-2 py-2.5"><dt class="text-xs text-mute [overflow-wrap:anywhere]">{{ t('coupons.uses.sales') }}</dt><dd class="tabular font-display text-xl font-semibold [overflow-wrap:anywhere]">{{ money(x.sales, x.currency) }}</dd></div>
    </dl>
    <div v-if="!rows && !failed" class="space-y-2" aria-busy="true" :aria-label="t('common.loading')"><div class="skel h-14 rounded-card" /><div class="skel h-14 rounded-card" /><div class="skel h-14 rounded-card" /></div>
    <p v-else-if="rows && !rows.length" class="py-8 text-center text-mute">{{ t('coupons.uses.empty') }}</p>
    <ul v-else-if="rows" class="divide-y divide-line">
      <li v-for="u in rows" :key="u.order_id" class="flex items-start justify-between gap-3 py-3 text-sm">
        <div class="min-w-0">
          <p class="truncate font-semibold">{{ u.buyer_name }}</p>
          <p class="truncate text-mute">{{ u.buyer_email }}</p>
          <p class="text-mute [overflow-wrap:anywhere]"><span class="font-mono text-ink">{{ u.reference }}</span> · <template v-if="!coupon.event">{{ u.event_title }} · </template>{{ t('coupons.uses.count', u.quantity) }} · {{ fmtDate(u.created_at, { day: 'numeric', month: 'short' }) }}, {{ fmtTime(u.created_at) }}</p>
          <span v-if="u.status !== 'PAID'" class="mt-1 inline-block rounded-tag px-2 py-0.5 text-xs font-semibold" :class="ORDER_TONE[u.status]">{{ t(`tickets.status.${u.status}`) }}</span>
        </div>
        <p class="tabular shrink-0 text-right font-semibold">−{{ money(u.discount, u.currency) }}</p>
      </li>
    </ul>
    <div v-if="failed" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ t('coupons.loadFailed') }} <button type="button" class="font-semibold underline" @click="load(!!rows)">{{ t('common.retry') }}</button></div>
    <div v-else-if="next" class="text-center"><UiAppButton variant="outline" :disabled="loading" @click="load(true)">{{ t('coupons.uses.more') }}</UiAppButton></div>
  </div>
</template>
