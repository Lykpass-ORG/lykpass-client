<script setup lang="ts">
import { Lock, ShieldCheck, Users } from 'lucide-vue-next'
import { getEvent } from '~/data/events'
import { bookingBlock } from '~/composables/useEventOps'
import type { Attendee } from '~/types'

const { t } = useI18n()
const localePath = useLocalePath()
useHead(() => ({ title: `${t('checkout.title')} · Lykpass` }))
const cart = useCart()
const orders = useOrders()
const event = computed(() => (cart.value.slug ? getEvent(cart.value.slug) : undefined))
const cur = computed(() => event.value?.currency ?? 'NGN')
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
          label: l.tier.groupSize > 1 ? t('checkout.slot.guestOf', { n: person + 1, total: l.tier.groupSize }) : many ? t('checkout.slot.attendeeN', { n: unit + 1 }) : t('checkout.slot.attendee') })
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
  if (!e) return t('checkout.stock.unavailable')
  const block = bookingBlock(e)
  if (block) return block
  for (const l of lines.value) { if (l.tier.remaining <= 0) return t('checkout.stock.soldOut', { tier: l.tier.name }); if (l.tier.remaining < l.qty) return t('checkout.stock.fewLeft', { n: l.tier.remaining, tier: l.tier.name, qty: l.qty }, l.tier.remaining) }
  return ''
}
const fullName = (v: string) => v.trim().split(/\s+/).filter(Boolean).length >= 2
const okEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim())
const emailsSeen = computed(() => {
  const all = [form.email, ...guests.map((g) => g.email)].map((e) => e.trim().toLowerCase()).filter(Boolean)
  return all.reduce<Record<string, number>>((m, e) => ((m[e] = (m[e] ?? 0) + 1), m), {})
})
const nameErr = (v: string) => (fullName(v) ? '' : t('checkout.err.name'))
const emailErr = (v: string) => (!okEmail(v) ? t('checkout.err.email') : (emailsSeen.value[v.trim().toLowerCase()] ?? 0) > 1 ? t('checkout.err.emailDup') : '')
const errors = computed(() => ({
  agree: !form.agree ? t('checkout.err.agree') : '',
  age: minAge.value && !form.age ? t('checkout.err.age', { age: minAge.value }) : '',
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
  await navigateTo(localePath({ path: '/tickets', query: { new: id } }))
}
const methods = computed(() => (['card', 'transfer', 'ussd'] as const).map((v) => [v, t(`checkout.methods.${v}.label`), t(`checkout.methods.${v}.hint`)] as const))
const inputCls = 'mt-1.5 w-full rounded-card border bg-paper px-4 py-3.5 field-draw focus:outline-none'
</script>

<template>
  <div class="mx-auto max-w-[70rem] px-5 pt-10 sm:px-8">
    <div v-if="!event || !lines.length" class="mx-auto mt-6 max-w-md text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h1 class="mt-4 font-display text-2xl font-semibold">{{ t('checkout.empty.title') }}</h1>
      <p class="mt-2 text-mute">{{ t('checkout.empty.body') }}</p>
      <UiAppButton :to="localePath('/events')" class="mt-6">{{ t('checkout.empty.cta') }}</UiAppButton>
    </div>
    <div v-else>
      <h1 class="border-b-2 border-ink pb-4 font-display text-4xl font-semibold [overflow-wrap:anywhere] min-[380px]:text-5xl sm:text-6xl">{{ t('checkout.title') }}</h1>
      <div class="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <form class="min-w-0 space-y-8" novalidate @submit.prevent="pay">
          <section aria-labelledby="who-h">
            <h2 id="who-h" class="font-display text-3xl font-semibold">{{ t('checkout.buyer.title') }}</h2>
            <p class="mt-1 text-sm text-mute">{{ t('checkout.buyer.body') }}</p>
            <div class="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label for="name" class="text-sm font-medium">{{ t('checkout.fullName') }}</label>
                <input id="name" v-model="form.name" autocomplete="name" autocapitalize="words" enterkeyhint="next" :class="[inputCls, touched && nameErr(form.name) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!nameErr(form.name)" aria-describedby="name-e" />
                <p v-if="touched && nameErr(form.name)" id="name-e" class="mt-1 text-sm text-bad">{{ nameErr(form.name) }}</p>
              </div>
              <div>
                <label for="email" class="text-sm font-medium">{{ t('checkout.email') }}</label>
                <input id="email" v-model="form.email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" :spellcheck="false" enterkeyhint="next" :class="[inputCls, touched && emailErr(form.email) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!emailErr(form.email)" aria-describedby="email-e" />
                <p v-if="touched && emailErr(form.email)" id="email-e" class="mt-1 text-sm text-bad">{{ emailErr(form.email) }}</p>
              </div>
            </div>
          </section>

          <section v-if="guests.length" aria-labelledby="guests-h" class="border-t border-line pt-8">
            <h2 id="guests-h" class="font-display text-3xl font-semibold">{{ t('checkout.guests.title') }}</h2>
            <p class="mt-1 text-sm text-mute">{{ t('checkout.guests.body') }}</p>
            <div class="mt-5 space-y-5">
              <div v-for="(g, i) in guests" :key="i">
                <p v-if="i === 0 || slots[i + 1]!.group !== slots[i]!.group || slots[i + 1]!.lineIdx !== slots[i]!.lineIdx" class="mb-2 text-sm font-medium text-ink">{{ slots[i + 1]!.group }}</p>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label :for="`gn-${i}`" class="text-sm font-medium text-mute">{{ t('checkout.guests.nameLabel', { label: slots[i + 1]!.label }) }}</label>
                    <input :id="`gn-${i}`" v-model="g.name" autocomplete="off" autocapitalize="words" enterkeyhint="next" :class="[inputCls, touched && nameErr(g.name) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!nameErr(g.name)" />
                    <p v-if="touched && nameErr(g.name)" class="mt-1 text-sm text-bad">{{ nameErr(g.name) }}</p>
                  </div>
                  <div>
                    <label :for="`ge-${i}`" class="text-sm font-medium text-mute">{{ t('checkout.email') }}</label>
                    <input :id="`ge-${i}`" v-model="g.email" type="email" inputmode="email" autocomplete="off" autocapitalize="off" :spellcheck="false" enterkeyhint="next" :class="[inputCls, touched && emailErr(g.email) ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!emailErr(g.email)" />
                    <p v-if="touched && emailErr(g.email)" class="mt-1 text-sm text-bad">{{ emailErr(g.email) }}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <fieldset class="border-t border-line pt-8">
            <legend class="float-left w-full font-display text-3xl font-semibold leading-none">{{ t('checkout.payment.title') }}</legend>
            <div class="clear-both overflow-hidden rounded-card pt-5 [&>label+label]:border-t-0">
              <label v-for="[v, l, d] in methods" :key="v" class="flex cursor-pointer items-center gap-4 border border-line bg-surface p-4 transition-[background-color,box-shadow] duration-150 first:rounded-t-card last:rounded-b-card has-[:checked]:bg-tint has-[:checked]:shadow-[inset_3px_0_0_var(--brand)]">
                <input v-model="form.method" type="radio" name="method" :value="v" class="h-5 w-5 shrink-0 accent-[var(--brand)]" />
                <span class="min-w-0"><span class="block font-medium">{{ l }}</span><span class="block text-sm text-mute">{{ d }}</span></span>
              </label>
            </div>
            <p class="mt-4 flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('checkout.payment.note') }}</p>
          </fieldset>

          <div>
            <label class="flex items-start gap-3 py-1 text-sm"><input v-model="form.agree" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" /> <i18n-t keypath="checkout.agree" tag="span" scope="global" class="min-w-0 [overflow-wrap:anywhere]"><template #policy><em class="not-italic text-mute">{{ event.refundPolicy }}</em></template></i18n-t></label>
            <p v-if="touched && errors.agree" class="mt-1 text-sm text-bad">{{ errors.agree }}</p>
          </div>
          <div v-if="minAge"><label class="flex items-start gap-3 py-1 text-sm"><input v-model="form.age" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" /> <span>{{ t('checkout.ageConfirm', { age: minAge }) }}</span></label><p v-if="touched && errors.age" class="mt-1 text-sm text-bad">{{ errors.age }}</p></div>
          <p v-if="tooYoung" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert"><i18n-t keypath="checkout.tooYoung" scope="global"><template #age>{{ myAge }}</template><template #min>{{ minAge }}</template><template #link><NuxtLink :to="localePath('/account')" class="font-semibold underline">{{ t('checkout.yourAccount') }}</NuxtLink></template></i18n-t></p>
          <p v-if="touched && errors.any" class="rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ t('checkout.fixErrors') }}</p>
          <div v-if="stockError" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert"><p class="font-semibold">{{ t('checkout.stock.title') }}</p><p class="mt-0.5">{{ stockError }}</p><NuxtLink :to="localePath(`/events/${event.slug}`)" class="mt-2 inline-block font-semibold underline">{{ t('checkout.stock.back') }}</NuxtLink></div>
          <UiAppButton type="submit" size="lg" block class="!whitespace-normal" :disabled="paying">{{ paying ? t('checkout.paying') : t('checkout.pay', { amount: naira(total, cur) }) }}</UiAppButton>
        </form>

        <aside class="min-w-0 lg:sticky lg:top-24 lg:self-start" aria-labelledby="sum-h">
          <div class="relative rounded-card bg-surface shadow-soft ring-1 ring-line">
            <img :src="event.image" alt="" class="aspect-[16/7] w-full rounded-t-card object-cover" />
            <div class="p-5">
            <h2 id="sum-h" class="sr-only">{{ t('checkout.summary.title') }}</h2>
            <p class="font-display text-3xl font-semibold leading-none [overflow-wrap:anywhere]">{{ event.title }}</p>
            <p class="meta mt-2">{{ fmtDate(event.startsAt, null, event.timezone) }} {{ fmtTime(event.startsAt, event.timezone) }} {{ zoneLabel(event.timezone, event.startsAt) }}</p>
            <ul class="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              <li v-for="l in lines" :key="l.tier.id" class="flex justify-between gap-3"><span class="min-w-0 [overflow-wrap:anywhere]">{{ l.qty }} × {{ l.tier.name }}<span v-if="l.tier.groupSize > 1" class="text-mute"> {{ t('checkout.summary.admits', l.tier.groupSize) }}</span></span><span class="tabular shrink-0">{{ naira(l.tier.price * l.qty, cur) }}</span></li>
            </ul>
            <p class="mt-3 text-sm text-mute">{{ t('checkout.summary.people', slots.length) }}</p>
            </div>
            <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
            <div class="p-5">
            <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><span class="text-sm font-medium">{{ t('checkout.summary.total', { n: count }) }}</span><span class="tabular font-display text-3xl font-semibold leading-none min-[380px]:text-4xl">{{ naira(total, cur) }}</span></div>
            <p class="mt-4 flex items-start gap-2 text-xs text-mute"><ShieldCheck class="mt-0.5 h-4 w-4 shrink-0 text-ok" :stroke-width="1.5" aria-hidden /> {{ t('checkout.summary.recheck') }}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>
