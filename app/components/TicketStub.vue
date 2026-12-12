<script setup lang="ts">
import { ChevronLeft, ChevronRight, CircleCheck, Maximize2, Pencil, X } from 'lucide-vue-next'
import type { ApiOrder, ApiTicket } from '~/utils/api'

/*
 * The stub of an order: the part scanned at the door. One ticket at a time with its code (`LYK1:<code>`),
 * the name on it and a pager through the rest. Under My tickets and on an order's own page (where a buyer
 * without an account sees their tickets), so a ticket looks the same everywhere.
 * `editable`: the buyer may put a ticket in someone else's name until it is scanned.
 */
const props = defineProps<{ order: ApiOrder; editable?: boolean }>()
const { t } = useI18n()
const api = useTicketsApi()
const toast = useToast()

/** Called off: no code to scan, even in the moments before the refund voids the ticket. */
const off = computed(() => eventOff(props.order))
const pick = ref(0)
const current = computed<ApiTicket | undefined>(() => props.order.tickets[Math.min(pick.value, Math.max(0, props.order.tickets.length - 1))])
const page = (d: number) => { const n = props.order.tickets.length; pick.value = (pick.value + d + n) % n }

/** Full screen, for the door: while there is a code and the event isn't over. */
const door = ref(false)
const showable = computed(() => !!current.value?.code && !off.value && !eventOver(props.order))

const editing = ref<ApiTicket | null>(null)
const newName = ref('')
const nameErr = ref('')
const saving = ref(false)
const openRename = (ticket: ApiTicket) => { editing.value = ticket; newName.value = ticket.holder_name; nameErr.value = '' }
const saveName = async () => {
  const ticket = editing.value
  if (!ticket) return
  if (newName.value.trim().split(/\s+/).filter(Boolean).length < 2) { nameErr.value = t('checkout.err.name'); return }
  saving.value = true
  try {
    Object.assign(ticket, await api.renameTicket(ticket.id, newName.value.trim(), props.order.id))
    editing.value = null
    toast.push(t('tickets.rename.done'))
  } catch (err) { nameErr.value = isApiError(err) && err.message ? err.message : t('tickets.rename.failed') } finally { saving.value = false }
}
const inputCls = 'mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3.5 field-draw focus:outline-none'
</script>

<template>
  <div class="relative flex flex-col items-center justify-center gap-3 border-t-[1.5px] border-dashed border-line p-6 md:border-l-[1.5px] md:border-t-0">
    <span class="ticket-notch ticket-notch-l -top-[8px] md:hidden" aria-hidden="true" /><span class="ticket-notch ticket-notch-r -top-[8px] md:hidden" aria-hidden="true" />
    <span class="ticket-notch ticket-notch-t -left-[8px] hidden md:block" aria-hidden="true" /><span class="ticket-notch ticket-notch-b -left-[8px] hidden md:block" aria-hidden="true" />
    <template v-if="current">
      <div class="relative h-56 w-56 max-w-full rounded-ctl bg-white p-1.5 ring-1 ring-line sm:h-48 sm:w-48">
        <TicketQr v-if="current.code && !off" :value="ticketQrText(current.code)" :label="t('tickets.qrFor', { name: current.holder_name })" />
        <div v-else class="grid h-full w-full place-items-center rounded bg-grp p-4 text-center text-sm text-mute">{{ order.status === 'PENDING' && !off ? t('tickets.qrAfterPayment') : t('tickets.qrVoid') }}</div>
        <span v-if="current.checked_in_at" class="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded bg-ok px-2 py-1 text-xs font-semibold text-white"><CircleCheck class="h-3.5 w-3.5" aria-hidden /> {{ t('tickets.scannedAt', { time: fmtTime(current.checked_in_at, order.event.timezone) }) }}</span>
      </div>
      <div class="w-full text-center">
        <p class="font-semibold [overflow-wrap:anywhere] md:text-sm">{{ current.holder_name }}</p>
        <p class="text-sm text-mute md:text-xs">{{ current.tier_name }}<template v-if="current.admits > 1"> · {{ t('tickets.people', current.admits) }}</template></p>
        <p v-if="current.code && !off" class="mt-1 font-mono text-xs tracking-wider text-mute">{{ groupCode(current.code) }}</p>
        <button v-if="editable && order.status === 'PAID' && !current.checked_in_at" type="button" class="mt-1 inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium md:min-h-10 md:text-xs text-brand-ink underline-offset-4 hover:underline" @click="openRename(current)"><Pencil class="h-3.5 w-3.5" aria-hidden /> {{ t('tickets.changeHolder') }}</button>
      </div>
      <UiAppButton v-if="showable" variant="soft" class="max-md:w-56" @click="door = true"><Maximize2 class="h-4 w-4 shrink-0" aria-hidden /> {{ t('me.door.open') }}</UiAppButton>
      <div v-if="order.tickets.length > 1" class="flex items-center gap-2">
        <button type="button" class="grid h-11 w-11 place-items-center rounded-full bg-tint hover:bg-tint-2 md:h-10 md:w-10" :aria-label="t('tickets.prev')" @click="page(-1)"><ChevronLeft class="h-4 w-4" aria-hidden /></button>
        <span class="tabular min-w-20 text-center text-sm text-mute" aria-live="polite">{{ t('tickets.nOfM', { n: pick + 1, m: order.tickets.length }) }}</span>
        <button type="button" class="grid h-11 w-11 place-items-center rounded-full bg-tint hover:bg-tint-2 md:h-10 md:w-10" :aria-label="t('tickets.next')" @click="page(1)"><ChevronRight class="h-4 w-4" aria-hidden /></button>
      </div>
    </template>
    <p v-else class="text-center text-sm text-mute">{{ t(off ? 'tickets.qrVoid' : 'tickets.qrAfterPayment') }}</p>

    <TicketDoor v-if="showable" v-model:open="door" :event="order.event" :tickets="order.tickets" :start="current?.id" />
    <Teleport to="body">
      <div v-if="editing" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="rn-h" @click.self="editing = null" @keydown.esc="editing = null">
        <form class="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:rounded-panel sm:p-6" @submit.prevent="saveName">
          <div class="flex items-start justify-between gap-3"><h2 id="rn-h" class="font-display text-2xl font-semibold">{{ t('tickets.rename.title') }}</h2><button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2" :aria-label="t('common.close')" @click="editing = null"><X class="h-4 w-4" aria-hidden /></button></div>
          <p class="mt-2 text-sm text-mute">{{ t('tickets.rename.body') }}</p>
          <label for="rn" class="mt-4 block text-sm font-medium">{{ t('checkout.fullName') }}</label>
          <input id="rn" v-model="newName" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="160" :class="inputCls" :aria-invalid="!!nameErr" />
          <p v-if="nameErr" class="mt-2 text-sm text-bad" role="alert">{{ nameErr }}</p>
          <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="editing = null">{{ t('common.cancel') }}</UiAppButton><UiAppButton type="submit" block :disabled="saving">{{ t('tickets.rename.save') }}</UiAppButton></div>
        </form>
      </div>
    </Teleport>
  </div>
</template>
