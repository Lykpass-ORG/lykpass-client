<script setup lang="ts">
import { TicketPercent } from 'lucide-vue-next'
/** Opened from a coupon link: keeps the code in the address for checkout and says so. Nothing shows without one. */
const props = defineProps<{ organizerId: string | undefined }>()
const { t } = useI18n()
const link = useCouponLink()
const code = ref('')
const look = () => {
  if (!props.organizerId) return
  // From the address itself: a page served from a cache may not know the query.
  const named = couponCode(new URLSearchParams(window.location.search).get('code') ?? '')
  if (isCouponCode(named)) link.keep(named, props.organizerId)
  code.value = link.codeFor(props.organizerId)
}
onMounted(look)
watch(() => props.organizerId, look)
</script>

<template>
  <p v-if="code" class="flex items-start gap-2.5 rounded-card bg-ok-tint px-4 py-3 text-sm text-ok" role="status">
    <TicketPercent class="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
    <i18n-t keypath="coupons.link.kept" tag="span" scope="global" class="min-w-0 [overflow-wrap:anywhere]"><template #code><strong class="font-mono font-semibold">{{ code }}</strong></template></i18n-t>
  </p>
</template>
