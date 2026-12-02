<script setup lang="ts">
import { Banknote, Info, Lock } from 'lucide-vue-next'
import { isOver } from '~/composables/useEventOps'
definePageMeta({ layout: 'organizer' })
useHead({ title: 'Payouts · Lykpass' })
const org = useOrganizer()
const orders = useOrders()
const list = useOrgEvents()
const toast = useToast()
const dlg = ref(false)
const rows = computed(() => list.value.map((e) => {
  const open = orders.value.filter((o) => o.eventSlug === e.slug && o.status === 'refund-requested').length
  const req = org.value.payouts[e.slug]
  let status: { tone: 'ok' | 'warn' | 'mute' | 'bad'; label: string; why?: string; can: boolean } = { tone: 'ok', label: 'Ready to request', can: true }
  if (req) status = req.state === 'approved' ? { tone: 'ok', label: 'Approved', why: 'Paid out by the payment provider on its normal schedule.', can: false } : req.state === 'held' ? { tone: 'bad', label: 'On hold', why: req.note || 'Held for review by Lykpass staff.', can: false } : { tone: 'warn', label: 'Requested', why: 'Waiting for a person at Lykpass to review.', can: false }
  else if (e.status === 'cancelled') status = { tone: 'mute', label: 'Nothing to pay out', why: 'Cancelled: ticket revenue goes back to buyers as refunds.', can: false }
  else if (e.moderation && e.moderation.state !== 'clear') status = { tone: 'warn', label: 'On hold', why: 'The listing is under review.', can: false }
  else if (!isOver(e)) status = { tone: 'mute', label: 'After the event', why: `Opens once it ends on ${fmtDate(e.endsAt)}.`, can: false }
  else if (open) status = { tone: 'warn', label: 'On hold', why: `${open} refund request${open === 1 ? '' : 's'} still open. They're decided first.`, can: false }
  else if (org.value.payoutAccount !== 'verified') status = { tone: 'warn', label: 'Needs an account', why: 'Add a payout account first.', can: false }
  return { e, status, gross: grossOf(e), open }
}))
const request = (slug: string) => { org.value.payouts[slug] = { state: 'requested', at: Date.now() }; toast.push('Payout requested. A person at Lykpass reviews it; you can\'t speed it up or approve it yourself.') }
const tones = { ok: 'bg-ok-tint text-ok', warn: 'bg-warn-tint text-warn', mute: 'bg-line text-mute', bad: 'bg-bad-tint text-bad' }
const link = () => { org.value.payoutAccount = 'verified'; dlg.value = false; toast.push('Payout account verified by the payment provider (simulated).') }
</script>

<template>
  <div class="max-w-4xl space-y-8">
    <header><h2 class="font-display text-3xl font-bold tracking-tight">Payouts</h2><p class="mt-1 text-mute">Ticket revenue is paid out after your event. A person at Lykpass approves every payout.</p></header>

    <section class="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-grp p-5" aria-labelledby="acc-h">
      <div class="flex items-start gap-3"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-[11px]" :class="org.payoutAccount === 'verified' ? 'bg-ok-tint text-ok' : 'bg-warn-tint text-warn'"><Banknote class="h-5 w-5" aria-hidden /></span><div><h3 id="acc-h" class="font-semibold">Payout account</h3><p class="text-sm text-mute">{{ org.payoutAccount === 'verified' ? 'Verified by the payment provider.' : 'Not added yet. You can\'t request a payout without one.' }}</p></div></div>
      <UiAppButton v-if="org.payoutAccount !== 'verified'" @click="dlg = true">Add payout account</UiAppButton>
      <span v-else class="rounded-full bg-ok-tint px-3 py-1.5 text-sm font-semibold text-ok">Verified</span>
    </section>

    <section aria-labelledby="ev-h"><h3 id="ev-h" class="mb-3 px-0.5 font-display text-xl font-bold">By event</h3>
      <ul class="overflow-hidden rounded-[20px] bg-grp">
        <li v-for="(r, i) in rows" :key="r.e.id" class="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-4" :class="i ? 'border-t border-sep' : ''">
          <div class="min-w-0 flex-1"><p class="truncate font-semibold">{{ r.e.title }}</p><p class="text-sm text-mute">{{ fmtDate(r.e.startsAt) }} · gross {{ naira(r.gross) }}</p><p v-if="r.status.why" class="mt-0.5 text-sm text-mute">{{ r.status.why }}</p></div>
          <span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="tones[r.status.tone]">{{ r.status.label }}</span>
          <UiAppButton variant="outline" :disabled="!r.status.can" @click="request(r.e.slug)">Request payout</UiAppButton>
        </li>
      </ul>
    </section>
    <div class="flex items-start gap-3 rounded-[20px] bg-grp p-4 text-sm text-mute"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><p>Gross is before payment provider fees and any fees in your agreement, which appear on each payout statement. Lykluk gifts and in-stream sales are paid by Lykluk and aren't part of this.</p></div>

    <Teleport to="body"><div v-if="dlg" class="fixed inset-0 z-[85] grid place-items-end bg-night/50 backdrop-blur-sm sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pa-h" @click.self="dlg = false">
      <div class="w-full max-w-md rounded-t-[28px] bg-surface p-6 shadow-lift sm:rounded-[28px]"><h2 id="pa-h" class="font-display text-2xl font-bold">Add a payout account</h2>
        <p class="mt-2 flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> You add your bank details on the payment provider's own page. Lykpass never sees or stores them. This prototype skips that step and marks the account verified.</p>
        <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = false">Cancel</UiAppButton><UiAppButton block @click="link">Continue to provider</UiAppButton></div></div></div></Teleport>
  </div>
</template>
