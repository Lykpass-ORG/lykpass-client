<script setup lang="ts">
import { CalendarX2, CreditCard, RotateCcw, X } from 'lucide-vue-next'
import type { ApiOrder } from '~/utils/api'
/*
 * What needs the buyer on Home. `pay`: payments left open, to finish or let go; they run out, so they come
 * before everything else. `news`: a cancelled event, a refund and where it stands; each can be put away,
 * which is kept on this device.
 */
const props = defineProps<{ orders: ApiOrder[]; now: number; kind: 'pay' | 'news' }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const localePath = useLocalePath()
const api = useTicketsApi()
const toast = useToast()
const { confirm } = useConfirm()
const refundNote = useRefundNote()

const KEY = 'lyk-put-away'
const read = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
const put = ref(import.meta.client ? read() : [])
/** Put away for where it stands now: a refund that has since been sent is news again. */
const idOf = (o: ApiOrder) => `${o.id}:${o.status}`
const hide = (o: ApiOrder) => { put.value = [...put.value, idOf(o)].slice(-40); try { localStorage.setItem(KEY, JSON.stringify(put.value)) } catch { /* private mode */ } }

const held = (o: ApiOrder) => o.status === 'PENDING' && !eventOff(o)
const open = (o: ApiOrder) => !o.payment?.expires_at || new Date(o.payment.expires_at).getTime() > props.now
const shown = computed(() => props.orders.filter((o) => (props.kind === 'pay' ? held(o) && open(o) : !held(o) && !put.value.includes(idOf(o)))).map((o) => {
  const title = o.event.title
  if (held(o)) return { o, icon: CreditCard, pay: true, title: t('me.notice.pay', { title }), body: o.payment?.expires_at ? t('order.pending.leftBody', { time: fmtTime(o.payment.expires_at, Intl.DateTimeFormat().resolvedOptions().timeZone) }) : t('order.pending.leftBodyNoTime') }
  const note = refundNote(o)
  const off = eventOff(o)
  return { o, icon: off ? CalendarX2 : RotateCcw, pay: false, title: t(off ? 'me.notice.off' : o.status === 'REFUNDED' ? 'me.notice.refunded' : 'me.notice.refunding', { title }), body: [note?.body, note?.sent].filter(Boolean).join(' ') }
}))
const pay = (o: ApiOrder) => { if (o.payment?.url) window.location.assign(o.payment.url) }
const busy = ref('')
const letGo = async (o: ApiOrder) => {
  if (!await confirm({ title: t('order.cancel.title'), body: t('order.cancel.body'), confirmLabel: t('order.cancel.confirm'), cancelLabel: t('order.cancel.keep'), tone: 'bad' })) return
  busy.value = o.id
  try { await api.cancel(o.id); toast.push(t('order.cancel.done')) } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('order.loadFailed'), { tone: 'bad' }) } finally { busy.value = '' }
  emit('changed')
}
</script>

<template>
  <section v-if="shown.length" :aria-label="t('me.notice.label')">
    <TransitionGroup name="notice" tag="ul" class="space-y-3">
      <li v-for="n in shown" :key="n.o.id" class="flex items-start gap-3 rounded-card p-4 sm:gap-3.5 sm:p-5" :class="n.pay ? 'bg-warn-tint' : 'bg-tint'">
        <component :is="n.icon" class="mt-0.5 h-5 w-5 shrink-0" :class="n.pay ? 'text-warn' : 'text-ink'" aria-hidden />
        <div class="min-w-0 flex-1 sm:flex sm:items-center sm:gap-5">
          <div class="min-w-0 flex-1">
            <h2 class="font-sans text-base font-semibold [overflow-wrap:anywhere]">{{ n.title }}</h2>
            <p class="mt-0.5 max-w-prose text-sm text-ink-2 [overflow-wrap:anywhere]">{{ n.body }}</p>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-1 max-sm:mt-3">
            <template v-if="n.pay">
              <UiAppButton v-if="n.o.payment?.url" @click="pay(n.o)">{{ t('order.pending.resume') }}</UiAppButton>
              <UiAppButton variant="ghost" :disabled="busy === n.o.id" @click="letGo(n.o)">{{ t('order.cancel.action') }}</UiAppButton>
            </template>
            <NuxtLink v-else :to="localePath(`/orders/${n.o.id}`)" class="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4 hover:text-brand-ink">{{ t('me.notice.view') }}</NuxtLink>
          </div>
        </div>
        <button v-if="!n.pay" type="button" class="-mr-2 -mt-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute transition-colors hover:bg-tint-2 hover:text-ink" :aria-label="t('me.notice.dismiss', { title: n.o.event.title })" @click="hide(n.o)"><X class="h-4 w-4" aria-hidden /></button>
      </li>
    </TransitionGroup>
  </section>
</template>

<style scoped>
.notice-leave-active { transition: opacity 0.16s ease; }
.notice-leave-to { opacity: 0; }
</style>
