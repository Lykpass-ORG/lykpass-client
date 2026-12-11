<script setup lang="ts">
import { CircleAlert, Plus, TicketPercent, X } from 'lucide-vue-next'
import type { ApiQuoteCoupon } from '~/utils/api'

/**
 * The coupon line of an order summary. Closed it is one quiet line; opened, a field and a button; applied,
 * the code, what it gives and a way to take it off. A code that can't be used says why (the API's words) and
 * stays in the field, so a typo can be fixed. `apply` is asked to price the order again with the code
 * ('' takes it off).
 */
const props = defineProps<{ coupon: ApiQuoteCoupon | null; busy: boolean; /** What went wrong outside the quote, e.g. refused when the order was placed. */ problem?: string }>()
const emit = defineEmits<{ apply: [code: string] }>()
const { t } = useI18n()
const open = ref(false)
const typed = ref('')
const empty = ref(false)
const field = ref<HTMLInputElement | null>(null)
const error = computed(() => (empty.value ? t('coupons.checkout.empty') : props.problem || (props.coupon && !props.coupon.applied ? props.coupon.message ?? '' : '')))
watch(() => [props.coupon, props.problem] as const, ([c, p]) => {
  if (c && !c.applied) { typed.value = c.code; open.value = true }
  if (p) open.value = true
}, { immediate: true })
const show = () => { open.value = true; nextTick(() => field.value?.focus()) }
const apply = () => {
  const code = couponCode(typed.value)
  empty.value = !code
  if (code && !props.busy) emit('apply', code)
}
const remove = () => { typed.value = ''; open.value = false; emit('apply', '') }
</script>

<template>
  <div aria-live="polite">
    <div v-if="coupon?.applied" class="flex items-start gap-3 rounded-card bg-ok-tint p-3 text-ok">
      <TicketPercent class="mt-0.5 h-5 w-5 shrink-0" :stroke-width="1.5" aria-hidden />
      <div class="min-w-0 flex-1">
        <p class="font-mono text-sm font-semibold [overflow-wrap:anywhere]">{{ coupon.code }}</p>
        <p class="text-sm [overflow-wrap:anywhere]">{{ coupon.message || coupon.deal }}</p>
      </div>
      <button type="button" class="-m-1 grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-ok/10 disabled:opacity-50" :disabled="busy" :aria-label="t('coupons.checkout.remove', { code: coupon.code })" @click="remove"><X class="h-4 w-4" aria-hidden /></button>
    </div>
    <button v-else-if="!open" type="button" class="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-ink underline-offset-4 hover:underline" @click="show"><Plus class="h-4 w-4" aria-hidden /> {{ t('coupons.checkout.have') }}</button>
    <!-- Not a <form>: Enter applies the code and never places the order. -->
    <div v-else>
      <label for="coupon" class="text-sm font-medium">{{ t('coupons.checkout.label') }}</label>
      <div class="mt-1.5 flex gap-2">
        <input id="coupon" ref="field" v-model="typed" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" maxlength="40" class="w-full min-w-0 flex-1 rounded-card border bg-paper px-3.5 py-2.5 font-mono uppercase field-draw focus:outline-none" :class="error ? 'border-bad' : 'border-line'" :aria-invalid="!!error" aria-describedby="coupon-e" @input="empty = false" @keydown.enter.prevent="apply" />
        <UiAppButton variant="night" class="shrink-0" :disabled="busy" @click="apply">{{ busy ? t('coupons.checkout.checking') : t('coupons.checkout.apply') }}</UiAppButton>
      </div>
      <p v-if="error" id="coupon-e" class="mt-2 flex items-start gap-1.5 text-sm text-bad"><CircleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span class="min-w-0 [overflow-wrap:anywhere]">{{ error }}</span></p>
    </div>
  </div>
</template>
