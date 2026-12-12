<script setup lang="ts">
import { ArrowLeft, Clock, Loader2, Lock, LogIn, ShieldCheck } from 'lucide-vue-next'
import type { ApiEvent, ApiMarketingConsent, ApiQuote } from '~/utils/api'

/*
 * Checkout. The cart (event + tiers + quantities, chosen on the event page) is priced by the API, which is
 * the only judge of prices, fees and stock. Placing the order holds the tickets and hands over to the
 * payment company's own page; the buyer comes back to /orders/<id>. Free tickets are issued at once.
 *
 * No account needed. Signed out, the buyer gives a name and an email (typed twice: it is where the tickets
 * and the receipt go); the order's key is kept on this device (useOrderKeys) and in the emailed links.
 * Signing in instead is offered, never required.
 *
 * A coupon (typed here, or brought by a link: useCouponLink) is priced by the API like everything else. One that
 * can't be used says why and the order stays at full price; only an applied one is sent with the order.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
useHead(() => ({ title: `${t('checkout.title')} · Lykpass` }))
const auth = useAuth()
const cart = useCart()
const tickets = useTicketsApi()
const events = useEvents()
const marketing = useMarketingApi()
const couponLink = useCouponLink()

const ready = ref(false)
const event = ref<ApiEvent | null>(null)
const quote = ref<ApiQuote | null>(null)
const problem = ref('')
const loading = ref(true)

const guest = computed(() => ready.value && !auth.signedIn.value)
const items = computed(() => cart.value.lines.filter((l) => l.qty > 0).map((l) => ({ tier_id: l.tierId, quantity: l.qty })))

/* The organizer's emails: asked, never assumed. The sentence is the API's, kept as proof of the yes; nothing
   is asked of someone who gets them already, and a failed read only means there is no box. */
const news = ref<ApiMarketingConsent | null>(null)
const askAboutNews = async (organizerId: string) => { try { news.value = await marketing.consent(organizerId) } catch { news.value = null } }

const load = async () => {
  problem.value = ''
  loading.value = true
  try {
    const slug = cart.value.slug
    if (!slug || !items.value.length) return
    event.value = await events.fetchEvent(slug)
    if (!event.value) { problem.value = t('checkout.stock.unavailable'); return }
    quote.value = await tickets.quote(event.value.id, items.value, couponLink.codeFor(event.value.organizer.id))
    void askAboutNews(event.value.organizer.id)
  } catch (e) {
    quote.value = null
    problem.value = isApiError(e) && e.message ? e.message : t('checkout.err.load')
  } finally { loading.value = false }
}
onMounted(async () => {
  await auth.restore()
  ready.value = true
  form.name = auth.state.value.user?.full_name ?? ''
  await load()
})

/* The coupon: every change is a new quote, and the last one asked for is the one shown. */
const pricing = ref(false)
const couponProblem = ref('')
const coupon = computed(() => (quote.value?.coupon?.applied ? quote.value.coupon.code : ''))
const applyCoupon = async (code: string) => {
  if (!event.value || pricing.value || placing.value || leaving.value) return
  pricing.value = true
  couponProblem.value = ''
  try {
    const next = await tickets.quote(event.value.id, items.value, code)
    quote.value = next
    if (next.coupon?.applied) couponLink.keep(next.coupon.code, event.value.organizer.id)
    else if (!code) couponLink.forget()
  } catch (e) {
    couponProblem.value = isApiError(e) ? e.fields.coupon || e.message || t('checkout.err.load') : t('checkout.err.load')
  } finally { pricing.value = false }
}

const cur = computed(() => quote.value?.currency ?? event.value?.currency ?? 'EUR')
const m = (minor: number) => money(minor, cur.value)
const form = reactive({ name: '', email: '', email2: '', terms: false, age: false, news: false })
const minAge = computed(() => Number(/(\d+)\s*\+/.exec(event.value?.age_guidance ?? '')?.[1]) || 0)
const touched = ref(false)
const nameErr = computed(() => (form.name.trim().split(/\s+/).filter(Boolean).length >= 2 ? '' : t('checkout.err.name')))
const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const errors = computed(() => ({
  name: nameErr.value,
  email: !guest.value || isEmail(form.email.trim()) ? '' : t('auth.err.email'),
  email2: !guest.value || !isEmail(form.email.trim()) || sameEmail(form.email, form.email2) ? '' : t('guest.checkout.emailMismatch'),
  terms: form.terms ? '' : t('checkout.err.terms'),
  age: minAge.value && !form.age ? t('checkout.err.age', { age: minAge.value }) : '',
}))
const invalid = computed(() => Object.values(errors.value).some(Boolean))
const blocked = computed(() => !!quote.value && quote.value.payment_required && !quote.value.payments_available)

const placing = ref(false)
/** Where the buyer goes next, once the order is placed. The basket is empty from then on, but this page stays as it is until the next one opens, which can take seconds. */
const leaving = ref('')
// Back from the payment page to this very page, as the browser kept it: on to the order, which is still held.
const onShow = (e: PageTransitionEvent) => { if (e.persisted && leaving.value) void navigateTo(leaving.value, { replace: true }) }
onMounted(() => window.addEventListener('pageshow', onShow))
onBeforeUnmount(() => window.removeEventListener('pageshow', onShow))
const submit = async () => {
  touched.value = true
  if (invalid.value || !event.value || !quote.value || blocked.value || placing.value || leaving.value || pricing.value) {
    if (invalid.value) nextTick(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  placing.value = true
  problem.value = ''
  try {
    // A checkout this device left open for the same event is let go first, so its tickets aren't held
    // twice (signed in, the API does this itself).
    if (guest.value) await releaseOpenCheckouts(event.value.id)
    const order = await tickets.place({
      event_id: event.value.id, items: items.value, buyer_name: form.name.trim(), accept_terms: form.terms, marketing_opt_in: form.news && !!news.value && !news.value.subscribed,
      ...(coupon.value ? { coupon: coupon.value } : {}),
      ...(guest.value ? { buyer_email: form.email.trim().toLowerCase() } : {}),
    })
    const toPay = order.status === 'PENDING' ? order.payment?.url : undefined
    leaving.value = localePath({ path: `/orders/${order.id}`, query: toPay ? { cancelled: '1' } : {} })
    cart.value = { slug: null, lines: [] }
    couponLink.forget()
    if (toPay) {
      // Back from the payment page opens the order, where paying can go on, instead of an empty checkout.
      window.history.replaceState(window.history.state, '', leaving.value)
      window.location.assign(toPay) // the payment company's own page
      return
    }
    await navigateTo(leaving.value)
  } catch (e) {
    problem.value = isApiError(e) && e.message ? e.message : t('checkout.err.place')
    // Refused between the quote and the order (used up meanwhile, or this email has used it already): back to
    // the full price, with the reason under the code. Nobody pays a price they haven't seen.
    if (isApiError(e) && e.code === 'COUPON_NOT_USABLE') {
      couponLink.forget()
      couponProblem.value = e.message
      problem.value = t('coupons.checkout.removed')
      try { quote.value = await tickets.quote(event.value.id, items.value) } catch { quote.value = null }
    }
    // Prices or stock may have moved: show what is true now.
    if (isApiError(e) && ['TICKETS_UNAVAILABLE', 'TICKET_TIER_NOT_ON_SALE', 'EVENT_NOT_ON_SALE', 'TICKET_TIER_QUANTITY'].includes(e.code)) {
      try { quote.value = await tickets.quote(event.value.id, items.value, coupon.value) } catch { quote.value = null }
    }
  } finally { placing.value = false }
}

/** Cancels this device's own unpaid checkouts for the event (each opened with its key; a paid one says no). */
const releaseOpenCheckouts = async (eventId: string) => {
  const recent = keptOrders().filter((o) => o.event === eventId && Date.now() - o.at < 60 * 60 * 1000)
  await Promise.all(recent.map(async (o) => { try { await tickets.cancel(o.id) } catch { /* paid, gone or already let go */ } }))
}

const when = computed(() => {
  const e = event.value
  if (!e) return ''
  return `${fmtDate(e.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, e.timezone)}, ${fmtTime(e.starts_at, e.timezone)} ${zoneLabel(e.timezone, e.starts_at)}`
})
/** Followed from home, it also says the time on the buyer's own clock. */
const yourTime = computed(() => { const e = event.value; return e && e.format !== 'IN_PERSON' ? fmtYourTime({ startsAt: e.starts_at, endsAt: e.ends_at, timezone: e.timezone }) : '' })
const place = computed(() => [event.value?.venue, event.value?.city].filter(Boolean).join(', '))
const payLabel = computed(() => {
  const q = quote.value
  if (!q) return t('checkout.pay', { amount: '' })
  return q.payment_required ? t('checkout.pay', { amount: m(q.total) }) : t('checkout.getFree')
})
const loginTo = computed(() => localePath({ path: '/auth/login', query: { next: route.fullPath } }))
const cover = computed(() => event.value?.image_url || DEFAULT_COVER)
const inputCls = 'mt-1.5 w-full rounded-card border bg-paper px-4 py-3.5 field-draw focus:outline-none'
</script>

<template>
  <div class="mx-auto max-w-[70rem] px-5 pb-16 pt-10 sm:px-8">
    <!-- Nothing chosen -->
    <div v-if="ready && !leaving && (!cart.slug || !items.length)" class="mx-auto mt-6 max-w-md text-center">
      <BrandBoris :size="72" class="mx-auto" />
      <h1 class="mt-4 font-display text-2xl font-semibold">{{ t('checkout.empty.title') }}</h1>
      <p class="mt-2 text-mute">{{ t('checkout.empty.body') }}</p>
      <UiAppButton :to="localePath('/events')" class="mt-6">{{ t('checkout.empty.cta') }}</UiAppButton>
    </div>


    <div v-else-if="!ready || loading" class="space-y-4" aria-busy="true" :aria-label="t('checkout.loading')">
      <div class="skel h-14 w-2/3 rounded-card" />
      <div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]"><div class="skel h-80 rounded-panel" /><div class="skel h-96 rounded-panel" /></div>
    </div>

    <div v-else>
      <NuxtLink v-if="event" :to="localePath(`/events/${event.slug}`)" class="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-mute underline-offset-4 hover:text-ink hover:underline"><ArrowLeft class="h-4 w-4" aria-hidden /> {{ t('checkout.backToEvent') }}</NuxtLink>
      <h1 class="mt-2 border-b-2 border-ink pb-4 font-display text-4xl font-semibold [overflow-wrap:anywhere] min-[380px]:text-5xl sm:text-6xl">{{ t('checkout.title') }}</h1>

      <div v-if="!quote" class="mx-auto mt-10 max-w-md rounded-card bg-bad-tint p-5 text-bad" role="alert">
        <p class="font-semibold">{{ t('checkout.stock.title') }}</p>
        <p class="mt-1 text-sm">{{ problem }}</p>
        <div class="mt-4 flex flex-wrap gap-2">
          <UiAppButton v-if="event" :to="localePath(`/events/${event.slug}`)" variant="outline">{{ t('checkout.stock.back') }}</UiAppButton>
          <UiAppButton variant="ghost" @click="load">{{ t('common.retry') }}</UiAppButton>
        </div>
      </div>

      <div v-else class="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <!-- Summary first on a phone: what you're buying, then who you are, then pay. -->
        <aside class="min-w-0 lg:sticky lg:top-24 lg:order-last lg:self-start" aria-labelledby="sum-h">
          <div class="relative rounded-card bg-surface shadow-soft ring-1 ring-line">
            <img :src="cover" alt="" class="aspect-[16/7] w-full rounded-t-card object-cover" />
            <div class="p-5">
              <h2 id="sum-h" class="sr-only">{{ t('checkout.summary.title') }}</h2>
              <p class="font-display text-3xl font-semibold leading-none [overflow-wrap:anywhere]">{{ event?.title }}</p>
              <p class="meta mt-2">{{ when }}</p>
              <p v-if="yourTime" class="meta mt-1">{{ t('event.details.yourTime', { when: yourTime }) }}</p>
              <p v-if="place" class="mt-0.5 text-sm text-mute [overflow-wrap:anywhere]">{{ place }}</p>
              <p class="mt-1 text-sm text-mute">{{ t('checkout.summary.seller', { name: event?.organizer.name ?? '' }) }}</p>
              <ul class="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                <li v-for="l in quote.lines" :key="l.tier_id ?? l.name" class="flex justify-between gap-3">
                  <span class="min-w-0 [overflow-wrap:anywhere]">{{ l.quantity }} × {{ l.name }}<span v-if="l.group_size > 1" class="text-mute"> {{ t('checkout.summary.admits', l.group_size) }}</span></span>
                  <span class="tabular shrink-0">{{ l.unit_price ? m(l.unit_price * l.quantity) : t('common.free') }}</span>
                </li>
                <li v-if="quote.discount" class="flex justify-between gap-3 font-medium text-ok">
                  <span class="min-w-0 [overflow-wrap:anywhere]">{{ t('coupons.discount') }}</span>
                  <span class="tabular shrink-0">−{{ m(quote.discount) }}</span>
                </li>
                <li v-if="quote.fee" class="flex justify-between gap-3 text-mute">
                  <span class="min-w-0">{{ t('checkout.summary.fee') }}<span class="block text-xs">{{ t('checkout.summary.feeVat', { vat: m(quote.fee_tax), rate: fmtNumber(quote.tax_percent) }) }}</span></span>
                  <span class="tabular shrink-0">{{ m(quote.fee) }}</span>
                </li>
              </ul>
              <p class="mt-3 text-sm text-mute">{{ t('checkout.summary.people', quote.admits) }}</p>
              <CheckoutCoupon v-if="quote.payment_required || quote.coupon?.applied || couponProblem" class="mt-4 border-t border-line pt-4" :coupon="quote.coupon" :busy="pricing || !!leaving" :problem="couponProblem" @apply="applyCoupon" />
            </div>
            <div class="relative perf-x" aria-hidden="true"><span class="ticket-notch ticket-notch-l -top-[7px]" /><span class="ticket-notch ticket-notch-r -top-[7px]" /></div>
            <div class="p-5">
              <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><span class="text-sm font-medium">{{ t('checkout.summary.total', { n: quote.quantity }) }}</span><span class="tabular font-display text-3xl font-semibold leading-none min-[380px]:text-4xl">{{ quote.total ? m(quote.total) : t('common.free') }}</span></div>
              <p v-if="quote.payment_required" class="mt-4 flex items-start gap-2 text-xs text-mute"><Clock class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="1.5" aria-hidden /> {{ t('checkout.summary.hold', { n: quote.hold_minutes }) }}</p>
              <p class="mt-2 flex items-start gap-2 text-xs text-mute"><ShieldCheck class="mt-0.5 h-4 w-4 shrink-0 text-ok" :stroke-width="1.5" aria-hidden /> {{ t('checkout.summary.allIn') }}</p>
            </div>
          </div>
        </aside>

        <form class="min-w-0 space-y-8" novalidate @submit.prevent="submit">
          <section aria-labelledby="who-h">
            <h2 id="who-h" class="font-display text-3xl font-semibold">{{ t('checkout.buyer.title') }}</h2>
            <p class="mt-1 text-sm text-mute">{{ guest ? t('guest.checkout.body') : t('checkout.buyer.body') }}</p>
            <div v-if="guest" class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-grp px-4 py-3 text-sm">
              <LogIn class="h-4 w-4 shrink-0 text-brand-ink" aria-hidden />
              <span class="min-w-0 flex-1">{{ t('guest.checkout.haveAccount') }}</span>
              <NuxtLink :to="loginTo" class="inline-flex min-h-10 items-center font-semibold text-brand-ink underline underline-offset-4">{{ t('checkout.signIn.login') }}</NuxtLink>
            </div>
            <div class="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label for="name" class="text-sm font-medium">{{ t('checkout.fullName') }}</label>
                <input id="name" v-model="form.name" autocomplete="name" autocapitalize="words" enterkeyhint="done" maxlength="160" :class="[inputCls, touched && errors.name ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!errors.name" aria-describedby="name-e" />
                <p v-if="touched && errors.name" id="name-e" class="mt-1 text-sm text-bad">{{ errors.name }}</p>
              </div>
              <div v-if="!guest">
                <p class="text-sm font-medium">{{ t('checkout.email') }}</p>
                <p class="mt-1.5 truncate rounded-card border border-line bg-tint px-4 py-3.5 text-mute">{{ auth.state.value.user?.email }}</p>
              </div>
              <template v-else>
                <div class="min-w-0">
                  <label for="email" class="text-sm font-medium">{{ t('checkout.email') }}</label>
                  <input id="email" v-model="form.email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" enterkeyhint="next" maxlength="254" :class="[inputCls, touched && errors.email ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!errors.email" aria-describedby="email-e" />
                  <p v-if="touched && errors.email" id="email-e" class="mt-1 text-sm text-bad">{{ errors.email }}</p>
                </div>
                <div class="min-w-0 sm:col-start-2">
                  <label for="email2" class="text-sm font-medium">{{ t('guest.checkout.emailAgain') }}</label>
                  <input id="email2" v-model="form.email2" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" enterkeyhint="done" maxlength="254" :class="[inputCls, touched && errors.email2 ? 'border-bad' : 'border-line']" :aria-invalid="touched && !!errors.email2" aria-describedby="email2-e" />
                  <p v-if="touched && errors.email2" id="email2-e" class="mt-1 text-sm text-bad">{{ errors.email2 }}</p>
                </div>
              </template>
            </div>
            <p v-if="quote.quantity > 1" class="mt-3 text-sm text-mute">{{ guest ? t('guest.checkout.holders') : t('checkout.buyer.holders') }}</p>
          </section>

          <section v-if="quote.payment_required" aria-labelledby="pay-h" class="border-t border-line pt-8">
            <h2 id="pay-h" class="font-display text-3xl font-semibold">{{ t('checkout.payment.title') }}</h2>
            <p class="mt-3 flex items-start gap-2 text-sm text-mute"><Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {{ t('checkout.payment.note') }}</p>
            <p v-if="blocked" class="mt-4 rounded-card bg-warn-tint p-4 text-sm text-warn" role="alert">{{ t('checkout.payment.unavailable') }}</p>
          </section>

          <section aria-labelledby="legal-h" class="space-y-3 border-t border-line pt-8">
            <h2 id="legal-h" class="sr-only">{{ t('checkout.legal.title') }}</h2>
            <div v-if="minAge">
              <label class="flex items-start gap-3 py-1 text-sm"><input v-model="form.age" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" :aria-invalid="touched && !!errors.age" /> <span>{{ t('checkout.ageConfirm', { age: minAge }) }}</span></label>
              <p v-if="touched && errors.age" class="mt-1 text-sm text-bad">{{ errors.age }}</p>
            </div>
            <div>
              <label class="flex items-start gap-3 py-1 text-sm">
                <input v-model="form.terms" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" :aria-invalid="touched && !!errors.terms" />
                <i18n-t keypath="checkout.terms" tag="span" scope="global" class="min-w-0 [overflow-wrap:anywhere]">
                  <template #terms><NuxtLink :to="localePath('/legal/terms')" target="_blank" class="font-medium underline underline-offset-2">{{ t('checkout.termsLink') }}</NuxtLink></template>
                  <template #privacy><NuxtLink :to="localePath('/legal/privacy-policy')" target="_blank" class="font-medium underline underline-offset-2">{{ t('checkout.privacyLink') }}</NuxtLink></template>
                </i18n-t>
              </label>
              <p v-if="touched && errors.terms" class="mt-1 text-sm text-bad">{{ errors.terms }}</p>
            </div>
            <div v-if="news && !news.subscribed" class="border-t border-line pt-4">
              <p class="text-sm font-medium">{{ t('mkt.checkout.title', { name: news.organizer.name }) }} <span class="font-normal text-mute">{{ t('auth.optional') }}</span></p>
              <label class="mt-1 flex items-start gap-3 py-1 text-sm">
                <input v-model="form.news" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" aria-describedby="news-h" />
                <span class="min-w-0 text-mute [overflow-wrap:anywhere]">{{ news.text }}</span>
              </label>
              <p v-if="guest && form.news" id="news-h" class="ml-8 text-xs text-mute">{{ t('mkt.checkout.confirmLater') }}</p>
            </div>
            <div class="rounded-card bg-grp p-4 text-sm">
              <p class="font-medium">{{ t('checkout.refund.title') }}</p>
              <p class="mt-1 whitespace-pre-line text-mute [overflow-wrap:anywhere]">{{ event?.refund_policy || t('checkout.refund.none') }}</p>
              <p class="mt-3 text-xs text-mute">{{ t('checkout.withdrawal') }}</p>
            </div>
          </section>

          <p v-if="touched && invalid" class="rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ t('checkout.fixErrors') }}</p>
          <p v-if="problem" class="rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ problem }}</p>
          <div>
            <UiAppButton type="submit" size="lg" block class="!whitespace-normal" :disabled="placing || !!leaving || blocked || pricing" aria-live="polite"><Loader2 v-if="placing || leaving" class="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden /> {{ leaving && quote.payment_required ? t('checkout.redirecting') : placing || leaving ? t('checkout.placing') : payLabel }}</UiAppButton>
            <p class="mt-2 text-center text-xs text-mute">{{ quote.payment_required ? t('checkout.payHint') : t('checkout.freeHint') }}</p>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
