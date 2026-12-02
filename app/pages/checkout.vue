<script setup lang="ts">
import { Lock, ShieldCheck, Users } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
import { bookingBlock } from '~/composables/useEventOps'
import { admitsLabel } from '~/data/tierPresets'
import type { Attendee } from '~/types'

useHead({ title: 'Checkout · Lykpass' })
const cart = useCart()
const orders = useOrders()
const event = computed(() => (cart.value.slug ? getEvent(cart.value.slug) : undefined))
const lines = computed(() => event.value ? cart.value.lines.map((l) => ({ tier: event.value!.tiers.find((t) => t.id === l.tierId)!, qty: l.qty })).filter((l) => l.tier) : [])
const total = computed(() => lines.value.reduce((s, l) => s + l.tier.price * l.qty, 0))
const count = computed(() => lines.value.reduce((s, l) => s + l.qty, 0))

/** One slot per person attending. Slot 0 is the primary buyer. */
interface Slot { lineIdx: number; unit: number; person: number; label: string; group: string }
const slots = computed<Slot[]>(() => {
  const out: Slot[] = []
  lines.value.forEach((l, lineIdx) => {
    for (let unit = 0; unit < l.qty; unit++) {
      for (let person = 0; person < l.tier.groupSize; person++) {
        const many = l.qty > 1 || l.tier.groupSize > 1
        out.push({ lineIdx, unit, person, group: l.tier.groupSize > 1 || l.qty > 1 ? `${l.tier.name} ${unit + 1}` : l.tier.name,
          label: l.tier.groupSize > 1 ? `Guest ${person + 1} of ${l.tier.groupSize}` : many ? `Attendee ${unit + 1}` : 'Attendee' })
      }
    }
  })
  return out
})
const guests = reactive<{ name: string; email: string }[]>([])
watchEffect(() => {
  const need = Math.max(0, slots.value.length - 1)
  while (guests.length < need) guests.push({ name: '', email: '' })
  if (guests.length > need) guests.length = need
})

const form = reactive({ name: '', email: '', method: 'card' as 'card' | 'transfer' | 'ussd', agree: false, age: false })
const acct = useAccount('attendee')
const minAge = computed(() => Number(/(\d+)\+/.exec(event.value?.ageGuidance ?? '')?.[1]) || 0)
const myAge = computed(() => { if (!acct.value.dob) return null; const d = new Date(acct.value.dob), n = new Date(); let y = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) y--; return y })
const tooYoung = computed(() => minAge.value > 0 && myAge.value !== null && myAge.value < minAge.value)
const touched = ref(false)
const paying = ref(false)
const stockError = ref('')
/** Re-check the live record: sales state and tickets left. Returns a message when the order can't go through. */
const verify = () => {
  const e = event.value
  if (!e) return 'This event is no longer available.'
  const block = bookingBlock(e)
  if (block) return block
  for (const l of lines.value) { if (l.tier.remaining <= 0) return `${l.tier.name} just sold out. Go back to choose another ticket.`; if (l.tier.remaining < l.qty) return `Only ${l.tier.remaining} ${l.tier.name} ticket${l.tier.remaining === 1 ? '' : 's'} left, and you chose ${l.qty}. Go back to change it.` }
  return ''
}
const fullName = (v: string) => v.trim().split(/\s+/).filter(Boolean).length >= 2
const okEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim())
const emailsSeen = computed(() => {
  const all = [form.email, ...guests.map((g) => g.email)].map((e) => e.trim().toLowerCase()).filter(Boolean)
  return all.reduce<Record<string, number>>((m, e) => ((m[e] = (m[e] ?? 0) + 1), m), {})
})
const nameErr = (v: string) => (fullName(v) ? '' : 'Enter first and last name')
const emailErr = (v: string) => (!okEmail(v) ? 'Enter a valid email' : (emailsSeen.value[v.trim().toLowerCase()] ?? 0) > 1 ? 'Each person needs their own email' : '')
const errors = computed(() => ({
  agree: !form.agree ? 'Please accept the refund policy' : '',
  age: minAge.value && !form.age ? `Please confirm everyone is ${minAge.value} or older` : '',
  any: !!nameErr(form.name) || !!emailErr(form.email) || guests.some((g) => nameErr(g.name) || emailErr(g.email)) || !form.agree || (!!minAge.value && !form.age) || tooYoung.value,
}))

const pay = async () => {
  touched.value = true
  stockError.value = verify()
  if (errors.value.any || !event.value || stockError.value) return
  paying.value = true
  await new Promise((r) => setTimeout(r, 1100)) // stands in for the Paystack/Stripe redirect and webhook
  // Someone else may have bought while the provider confirmed: check again before taking the tickets.
  stockError.value = verify()
  if (stockError.value) { paying.value = false; return }
  for (const l of lines.value) l.tier.remaining -= l.qty
  const id = `LYK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
  const people = [{ name: form.name.trim(), email: form.email.trim() }, ...guests.map((g) => ({ name: g.name.trim(), email: g.email.trim() }))]
  lines.value.forEach((l, lineIdx) => {
    const attendees: Attendee[] = []
    slots.value.forEach((s, i) => {
      if (s.lineIdx !== lineIdx) return
      attendees.push({ id: `${id}-${i + 1}`, name: people[i]!.name, email: people[i]!.email, group: s.unit + 1, code: `${id}-${String(i + 1).padStart(2, '0')}` })
    })
    orders.value.unshift({ id: `${id}-${l.tier.id}`, eventSlug: event.value!.slug, tierId: l.tier.id, tierName: l.tier.name, qty: l.qty, groupSize: l.tier.groupSize, total: l.tier.price * l.qty,
      buyer: { name: form.name.trim(), email: form.email.trim() }, attendees, status: 'paid', placedAt: new Date().toISOString() })
  })
  cart.value = { slug: null, lines: [] }
  await navigateTo({ path: '/tickets', query: { new: id } })
}
const methods = [['card', 'Card', 'Paystack or Stripe, secured by the provider'], ['transfer', 'Bank transfer', 'Pay with a one-time account number'], ['ussd', 'USSD', 'Dial a code from your phone']] as const
const inputCls = 'mt-1.5 w-full rounded-2xl border bg-paper px-4 py-3.5 focus:border-brand focus:outline-none'
</script>

<template>
  <div class="mx-auto max-w-[70rem] px-5 pt-10 sm:px-8">
    <div v-if="!event || !lines.length" class="mx-auto max-w-md rounded-[var(--radius-panel)] bg-tint p-10 text-center">
      <BrandBoron :size="72" class="mx-auto" />
      <h1 class="mt-4 font-display text-2xl font-bold">Nothing to check out yet</h1>
      <p class="mt-2 text-mute">Pick an event and choose your tickets first.</p>
      <UiAppButton to="/events" class="mt-6">Browse events</UiAppButton>
    </div>
    <div v-else>
      <h1 class="font-display text-4xl font-extrabold">Checkout</h1>
      <div class="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem]">
        <form class="space-y-8" novalidate @submit.prevent="pay">
          <section aria-labelledby="who-h" class="rounded-[var(--radius-panel)] bg-surface p-6 ring-1 ring-line">
            <h2 id="who-h" class="font-display text-xl font-bold">Primary buyer</h2>
            <p class="mt-1 text-sm text-mute">You're booking and attending. Your receipt and ticket are sent here.</p>
            <div class="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label for="name" class="text-sm font-semibold">Full name</label>
                <input id="name" v-model="form.name" autocomplete="name" :class="[inputCls, touched && nameErr(form.name) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!nameErr(form.name)" aria-describedby="name-e" />
                <p v-if="touched && nameErr(form.name)" id="name-e" class="mt-1 text-sm text-bad">{{ nameErr(form.name) }}</p>
              </div>
              <div>
                <label for="email" class="text-sm font-semibold">Email</label>
                <input id="email" v-model="form.email" type="email" autocomplete="email" :class="[inputCls, touched && emailErr(form.email) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!emailErr(form.email)" aria-describedby="email-e" />
                <p v-if="touched && emailErr(form.email)" id="email-e" class="mt-1 text-sm text-bad">{{ emailErr(form.email) }}</p>
              </div>
            </div>
          </section>

          <section v-if="guests.length" aria-labelledby="guests-h" class="rounded-[var(--radius-panel)] bg-surface p-6 ring-1 ring-line">
            <h2 id="guests-h" class="flex items-center gap-2 font-display text-xl font-bold"><Users class="h-5 w-5 text-brand-ink" aria-hidden /> Who else is coming?</h2>
            <p class="mt-1 text-sm text-mute">Add the full name and email of every guest. Each person gets their own ticket and entry code by email.</p>
            <div class="mt-5 space-y-5">
              <div v-for="(g, i) in guests" :key="i">
                <p v-if="i === 0 || slots[i + 1]!.group !== slots[i]!.group || slots[i + 1]!.lineIdx !== slots[i]!.lineIdx" class="mb-2 text-sm font-semibold text-brand-ink">{{ slots[i + 1]!.group }}</p>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label :for="`gn-${i}`" class="text-sm font-medium text-mute">{{ slots[i + 1]!.label }}, full name</label>
                    <input :id="`gn-${i}`" v-model="g.name" autocomplete="off" :class="[inputCls, touched && nameErr(g.name) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!nameErr(g.name)" />
                    <p v-if="touched && nameErr(g.name)" class="mt-1 text-sm text-bad">{{ nameErr(g.name) }}</p>
                  </div>
                  <div>
                    <label :for="`ge-${i}`" class="text-sm font-medium text-mute">Email</label>
                    <input :id="`ge-${i}`" v-model="g.email" type="email" autocomplete="off" :class="[inputCls, touched && emailErr(g.email) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!emailErr(g.email)" />
                    <p v-if="touched && emailErr(g.email)" class="mt-1 text-sm text-bad">{{ emailErr(g.email) }}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <fieldset class="rounded-[var(--radius-panel)] bg-surface p-6 ring-1 ring-line">
            <legend class="px-1 font-display text-xl font-bold">Payment</legend>
            <div class="mt-4 space-y-3">
              <label v-for="[v, l, d] in methods" :key="v" class="flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors has-[:checked]:border-brand has-[:checked]:bg-tint" :class="form.method === v ? '' : 'border-line'">
                <input v-model="form.method" type="radio" name="method" :value="v" class="h-5 w-5 accent-[var(--brand)]" />
                <span><span class="block font-semibold">{{ l }}</span><span class="block text-sm text-mute">{{ d }}</span></span>
              </label>
            </div>
            <p class="mt-4 flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Card and bank details are entered on the payment provider's page. Lykpass never sees or stores them. This prototype simulates the payment.</p>
          </fieldset>

          <div>
            <label class="flex items-start gap-3 text-sm"><input v-model="form.agree" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> <span>I've read the refund policy for this event: <em class="not-italic text-mute">{{ event.refundPolicy }}</em></span></label>
            <p v-if="touched && errors.agree" class="mt-1 text-sm text-bad">{{ errors.agree }}</p>
          </div>
          <div v-if="minAge"><label class="flex items-start gap-3 text-sm"><input v-model="form.age" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> <span>This is a {{ minAge }}+ event. Everyone attending is {{ minAge }} or older and will bring valid ID. Without it, entry and Join live are refused.</span></label><p v-if="touched && errors.age" class="mt-1 text-sm text-bad">{{ errors.age }}</p></div>
          <p v-if="tooYoung" class="rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">Your profile says you're {{ myAge }}, and this event is {{ minAge }}+. You can't book it. If your date of birth is wrong, fix it in <NuxtLink to="/account" class="font-semibold underline">your account</NuxtLink>.</p>
          <p v-if="touched && errors.any" class="rounded-2xl bg-bad-tint p-3 text-sm text-bad" role="alert">Some details above need fixing before you can pay.</p>
          <div v-if="stockError" class="rounded-2xl bg-bad-tint p-4 text-sm text-bad" role="alert"><p class="font-semibold">We couldn't complete this order.</p><p class="mt-0.5">{{ stockError }}</p><NuxtLink :to="`/events/${event.slug}`" class="mt-2 inline-block font-semibold underline">Back to the event</NuxtLink></div>
          <UiAppButton type="submit" size="lg" block :disabled="paying">{{ paying ? 'Confirming with provider…' : `Pay ${naira(total)}` }}</UiAppButton>
        </form>

        <aside class="lg:sticky lg:top-28 lg:self-start" aria-labelledby="sum-h">
          <div class="rounded-[var(--radius-panel)] bg-tint p-6">
            <h2 id="sum-h" class="font-display text-xl font-bold">Order summary</h2>
            <div class="mt-4 flex gap-3">
              <img :src="event.image" alt="" class="h-16 w-16 rounded-2xl object-cover" />
              <div><p class="font-semibold leading-tight">{{ event.title }}</p><p class="mt-1 text-sm text-mute">{{ fmtDate(event.startsAt) }} · {{ fmtTime(event.startsAt) }}</p></div>
            </div>
            <ul class="mt-5 space-y-2 border-t border-line pt-5 text-sm">
              <li v-for="l in lines" :key="l.tier.id" class="flex justify-between gap-3"><span>{{ l.qty }} × {{ l.tier.name }}<span v-if="l.tier.groupSize > 1" class="text-mute"> ({{ admitsLabel(l.tier.groupSize).toLowerCase() }})</span></span><span class="tabular">{{ naira(l.tier.price * l.qty) }}</span></li>
            </ul>
            <p class="mt-3 text-sm text-mute">{{ slots.length }} {{ slots.length === 1 ? 'person' : 'people' }} attending</p>
            <div class="mt-5 flex items-baseline justify-between border-t border-line pt-5"><span class="font-semibold">Total ({{ count }})</span><span class="tabular font-display text-2xl font-extrabold">{{ naira(total) }}</span></div>
            <p class="mt-4 flex items-start gap-2 text-xs text-mute"><ShieldCheck class="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden /> Price and availability are re-checked against the event record when you pay.</p>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>
