<script setup lang="ts">
import { Check, Copy, Link as LinkIcon, MessageSquareText, Share2 } from 'lucide-vue-next'
import type { ApiCoupon } from '~/utils/api'

/**
 * Pass a coupon on: the link that fills the code in at checkout, the code alone, or a ready message. The
 * message names the conditions too (until when, for what): an offer has to say what it depends on.
 */
const props = defineProps<{ coupon: ApiCoupon }>()
const { t } = useI18n()
const toast = useToast()
const localePath = useLocalePath()
const orgId = useCurrentOrganizerId()
const termsOf = useCouponTerms()
const terms = computed(() => termsOf(props.coupon))
const url = computed(() => `${window.location.origin}${localePath(props.coupon.event ? `/events/${props.coupon.event.slug}` : `/organizers/${orgId.value}`)}?code=${encodeURIComponent(props.coupon.code)}`)
const message = computed(() => t('coupons.share.text', { deal: props.coupon.deal, code: props.coupon.code, terms: terms.value.join(' · '), url: url.value }))
const canShare = ref(false)
onMounted(() => { canShare.value = typeof navigator.share === 'function' })
const copied = ref('')
const copy = async (what: string, text: string) => {
  try { await navigator.clipboard.writeText(text); copied.value = what; setTimeout(() => { if (copied.value === what) copied.value = '' }, 2500) }
  catch { toast.push(t('event.share.copyFailed'), { tone: 'bad' }) }
}
const share = async () => { try { await navigator.share({ text: message.value }) } catch { /* the sheet was closed */ } }
const rows = computed(() => [
  { id: 'link', icon: LinkIcon, label: t('coupons.share.link'), hint: t('coupons.share.linkHint'), value: url.value },
  { id: 'code', icon: Copy, label: t('coupons.share.code'), hint: t('coupons.share.codeHint'), value: props.coupon.code },
  { id: 'text', icon: MessageSquareText, label: t('coupons.share.message'), hint: message.value, value: message.value },
])
</script>

<template>
  <div class="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
    <OrgCouponTicket :code="coupon.code" :deal="coupon.deal" :terms="terms" />
    <p v-if="coupon.state !== 'LIVE'" class="rounded-card bg-warn-tint p-3.5 text-sm text-warn">{{ t(`coupons.share.off.${coupon.state}`) }}</p>
    <UiAppButton v-if="canShare" size="lg" block @click="share"><Share2 class="h-4 w-4" aria-hidden /> {{ t('coupons.share.native') }}</UiAppButton>
    <ul class="divide-y divide-line overflow-hidden rounded-card ring-1 ring-line">
      <li v-for="r in rows" :key="r.id">
        <button type="button" class="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-tint" @click="copy(r.id, r.value)">
          <component :is="copied === r.id ? Check : r.icon" class="mt-0.5 h-5 w-5 shrink-0" :class="copied === r.id ? 'text-ok' : 'text-mute'" :stroke-width="1.75" aria-hidden />
          <span class="min-w-0"><span class="block font-semibold" aria-live="polite">{{ copied === r.id ? t('coupons.share.copied') : r.label }}</span><span class="mt-0.5 block text-sm text-mute [overflow-wrap:anywhere]">{{ r.hint }}</span></span>
        </button>
      </li>
    </ul>
  </div>
</template>
