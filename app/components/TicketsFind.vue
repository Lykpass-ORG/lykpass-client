<script setup lang="ts">
import { ArrowRight, LogIn, MailCheck, Search } from 'lucide-vue-next'
import type { ApiOrder } from '~/utils/api'

/*
 * My tickets, signed out. Tickets bought with an account are in it: sign in. Tickets bought without one
 * are found two ways: the orders already opened on this device (their keys are kept here, useOrderKeys),
 * and "email me my links" (POST /orders/lookup), which sends them to that address only and answers the
 * same whether there are any or not, so nobody learns who bought what.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const api = useTicketsApi()

const loginTo = computed(() => localePath({ path: '/auth/login', query: { next: route.fullPath } }))

const email = ref('')
const err = ref('')
const sending = ref(false)
const sentTo = ref('')
const send = async () => {
  err.value = ''
  const value = email.value.trim()
  if (!isEmail(value)) { err.value = t('auth.err.email'); return }
  sending.value = true
  try {
    await api.lookup(value)
    sentTo.value = value
  } catch (e) { err.value = isApiError(e) && e.message ? e.message : t('guest.find.failed') } finally { sending.value = false }
}

/* Orders opened here without an account: each is read with its key, newest first. */
const device = ref<ApiOrder[]>([])
onMounted(async () => {
  const kept = keptOrders().slice(0, 8)
  const found = await Promise.all(kept.map(async ({ id }) => {
    try { return await api.order(id) } catch (e) {
      if (isApiError(e) && e.code === 'ORDER_NOT_FOUND') forgetOrderKey(id)
      return null
    }
  }))
  device.value = found.filter((o): o is ApiOrder => !!o && o.status !== 'EXPIRED' && o.status !== 'CANCELLED')
})
const when = (o: ApiOrder) => `${fmtDate(o.event.starts_at, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, o.event.timezone)}, ${fmtTime(o.event.starts_at, o.event.timezone)}`
const inputCls = 'mt-1.5 w-full min-w-0 rounded-card border bg-paper px-4 py-3.5 field-draw focus:outline-none'
</script>

<template>
  <div>
    <div class="grid gap-5 md:grid-cols-2">
      <section class="rounded-panel bg-surface p-6 shadow-soft ring-1 ring-line sm:p-8" aria-labelledby="tf-in">
        <span class="grid h-12 w-12 place-items-center rounded-full bg-tint text-brand-ink"><LogIn class="h-5 w-5" aria-hidden /></span>
        <h2 id="tf-in" class="mt-4 font-display text-3xl font-semibold leading-tight">{{ t('tickets.signIn.title') }}</h2>
        <p class="mt-2 text-mute">{{ t('guest.find.accountBody') }}</p>
        <UiAppButton :to="loginTo" size="lg" class="mt-6 max-sm:w-full">{{ t('tickets.signIn.cta') }}</UiAppButton>
      </section>

      <section class="rounded-panel bg-surface p-6 shadow-soft ring-1 ring-line sm:p-8" aria-labelledby="tf-find" aria-live="polite">
        <span class="grid h-12 w-12 place-items-center rounded-full bg-tint text-brand-ink"><component :is="sentTo ? MailCheck : Search" class="h-5 w-5" aria-hidden /></span>
        <template v-if="sentTo">
          <h2 id="tf-find" class="mt-4 font-display text-3xl font-semibold leading-tight">{{ t('guest.find.sentTitle') }}</h2>
          <p class="mt-2 text-mute [overflow-wrap:anywhere]">{{ t('guest.find.sentBody', { email: sentTo }) }}</p>
          <button type="button" class="mt-5 inline-flex min-h-10 items-center text-sm font-medium text-brand-ink underline-offset-4 hover:underline" @click="sentTo = ''">{{ t('guest.find.again') }}</button>
        </template>
        <form v-else novalidate @submit.prevent="send">
          <h2 id="tf-find" class="mt-4 font-display text-3xl font-semibold leading-tight">{{ t('guest.find.title') }}</h2>
          <p class="mt-2 text-mute">{{ t('guest.find.body') }}</p>
          <label for="tf-email" class="mt-5 block text-sm font-medium">{{ t('checkout.email') }}</label>
          <input id="tf-email" v-model="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" enterkeyhint="send" maxlength="254" :class="[inputCls, err ? 'border-bad' : 'border-line']" :aria-invalid="!!err" aria-describedby="tf-e" />
          <p v-if="err" id="tf-e" class="mt-2 text-sm text-bad" role="alert">{{ err }}</p>
          <UiAppButton type="submit" size="lg" class="mt-4 max-sm:w-full" :disabled="sending">{{ sending ? t('guest.find.sending') : t('guest.find.send') }}</UiAppButton>
        </form>
      </section>
    </div>

    <section v-if="device.length" class="mt-10" aria-labelledby="tf-dev">
      <h2 id="tf-dev" class="font-display text-2xl font-semibold">{{ t('guest.find.device') }}</h2>
      <ul class="mt-4 divide-y divide-line overflow-hidden rounded-card bg-surface shadow-soft ring-1 ring-line">
        <li v-for="o in device" :key="o.id">
          <NuxtLink :to="localePath(`/orders/${o.id}`)" class="flex min-h-16 items-center gap-4 p-4 transition-colors hover:bg-grp sm:px-5">
            <img :src="o.event.image_url || DEFAULT_COVER" alt="" class="h-12 w-12 shrink-0 rounded-ctl object-cover" />
            <!-- On a phone the labels go under the date, so they never push the time out of sight. -->
            <span class="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:justify-between md:gap-4">
              <span class="min-w-0">
                <span class="block font-semibold leading-snug [overflow-wrap:anywhere]">{{ o.event.title }}</span>
                <span class="block text-sm text-mute">{{ when(o) }} · <span class="whitespace-nowrap">{{ t('tickets.people', o.admits) }}</span></span>
              </span>
              <span class="flex shrink-0 flex-wrap gap-2">
                <!-- A free ticket of a cancelled event: nothing was paid, so "Refunded" would only puzzle. -->
                <span v-if="o.total || !eventOff(o)" class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="ORDER_TONE[o.status]">{{ t(`tickets.status.${o.status}`) }}</span>
                <span v-if="o.event.status === 'CANCELLED'" class="rounded-tag bg-bad-tint px-2.5 py-1 text-xs font-semibold text-bad">{{ t('tickets.eventCancelled') }}</span>
              </span>
            </span>
            <ArrowRight class="h-4 w-4 shrink-0 text-mute" aria-hidden />
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
