<script setup lang="ts">
import { ArrowRight, ChevronDown } from 'lucide-vue-next'
import type { ApiOrder } from '~/utils/api'

/*
 * My tickets, signed out: the orders already opened on this device without an account (their keys are kept
 * here, useOrderKeys), at the top of the page because they are what most people come back for. Nothing shows
 * when there are none. Tickets still to be used come first, the soonest on top; then the rest, as last opened.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const api = useTicketsApi()

const MAX = 8
const FEW = 3
/* Read at once, so the space is held while the orders load and the page below doesn't jump. */
const kept = keptOrders().slice(0, MAX)
const orders = ref<ApiOrder[] | null>(kept.length ? null : [])
const usable = (o: ApiOrder) => (o.status === 'PAID' || o.status === 'PENDING') && !eventOff(o) && new Date(o.event.ends_at).getTime() > Date.now()
onMounted(async () => {
  if (!kept.length) return
  const found = await Promise.all(kept.map(async ({ id }) => {
    try { return await api.order(id) } catch (e) {
      // Gone, or never an order id (a damaged link): no use asking again.
      if (isApiError(e) && ['ORDER_NOT_FOUND', 'VALIDATION_ERROR'].includes(e.code)) forgetOrderKey(id)
      return null
    }
  }))
  const shown = found.filter((o): o is ApiOrder => !!o && o.status !== 'EXPIRED' && o.status !== 'CANCELLED')
  const next = shown.filter(usable).sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at))
  orders.value = [...next, ...shown.filter((o) => !usable(o))]
})
const all = ref(false)
const rows = computed(() => (all.value ? orders.value ?? [] : (orders.value ?? []).slice(0, FEW)))
const day = (o: ApiOrder) => fmtDate(o.event.starts_at, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, o.event.timezone)
const time = (o: ApiOrder) => fmtTime(o.event.starts_at, o.event.timezone)
</script>

<template>
  <section v-if="!orders || orders.length" aria-labelledby="tf-dev" :aria-busy="!orders">
    <h2 id="tf-dev" class="font-display text-2xl font-semibold">{{ t('guest.find.device') }}</h2>
    <div v-if="!orders" class="mt-4 space-y-px overflow-hidden rounded-card ring-1 ring-line" role="status">
      <span class="sr-only">{{ t('tickets.loading') }}</span>
      <div v-for="i in Math.min(kept.length, FEW)" :key="i" class="skel h-[10.5rem] md:h-20" aria-hidden="true" />
    </div>
    <div v-else class="mt-4 overflow-hidden rounded-card bg-surface shadow-soft ring-1 ring-line">
      <ul id="tf-dev-list" class="divide-y divide-line">
        <li v-for="o in rows" :key="o.id">
          <!-- On a phone the picture, date and time share the first line and the name and labels get the full
               width below, so a long name never becomes a narrow column. From md it is one row. -->
          <NuxtLink :to="localePath(`/orders/${o.id}`)" class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 p-4 transition-colors hover:bg-grp active:bg-grp sm:px-5 md:grid-cols-[auto_minmax(0,1fr)_auto_auto] md:gap-x-4">
            <img :src="o.event.image_url || DEFAULT_COVER" alt="" class="col-start-1 row-start-1 h-12 w-12 rounded-ctl object-cover md:row-span-2" />
            <span class="col-span-full row-start-2 mt-3 text-pretty font-semibold leading-snug [overflow-wrap:anywhere] md:col-span-1 md:col-start-2 md:row-start-1 md:mt-0 md:self-end">{{ o.event.title }}</span>
            <span class="col-start-2 row-start-1 text-sm text-mute md:row-start-2 md:self-start">
              <span class="block font-medium text-ink md:inline md:font-normal md:text-mute">{{ day(o) }}<span class="max-md:hidden">, </span></span>
              <span>{{ time(o) }} · <span class="whitespace-nowrap">{{ t('tickets.people', o.admits) }}</span></span>
            </span>
            <span class="col-span-full row-start-3 mt-2.5 flex flex-wrap gap-2 md:col-span-1 md:col-start-3 md:row-span-2 md:row-start-1 md:mt-0">
              <!-- A free ticket of a cancelled event: nothing was paid, so "Refunded" would only puzzle. -->
              <span v-if="o.total || !eventOff(o)" class="rounded-tag px-2.5 py-1 text-xs font-semibold" :class="ORDER_TONE[o.status]">{{ t(`tickets.status.${o.status}`) }}</span>
              <span v-if="o.event.status === 'CANCELLED'" class="rounded-tag bg-bad-tint px-2.5 py-1 text-xs font-semibold text-bad">{{ t('tickets.eventCancelled') }}</span>
            </span>
            <ArrowRight class="col-start-3 row-start-1 h-4 w-4 text-mute md:col-start-4 md:row-span-2" aria-hidden />
          </NuxtLink>
        </li>
      </ul>
      <button v-if="orders.length > FEW" type="button" class="flex min-h-12 w-full items-center justify-center gap-2 border-t border-line px-4 text-sm font-medium text-brand-ink transition-colors hover:bg-grp active:bg-grp" :aria-expanded="all" aria-controls="tf-dev-list" @click="all = !all">
        {{ all ? t('guest.find.deviceLess') : t('guest.find.deviceAll', { n: orders.length }) }}
        <ChevronDown class="h-4 w-4 transition-transform" :class="all && 'rotate-180'" aria-hidden />
      </button>
    </div>
  </section>
</template>
