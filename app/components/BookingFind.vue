<script setup lang="ts">
import { ArrowRight, TicketCheck } from 'lucide-vue-next'

/*
 * "Open a booking": the booking ID printed on every ticket and receipt, six characters like an airline's
 * (the first bookings have `LYK-7Q4M-X2KD`, which opens with or without the LYK).
 * A booking made with the account that is signed in opens at once. Any other needs the email it was made
 * with as well, so an ID alone (read over a shoulder, or guessed) opens nothing. Signed out, both are asked
 * for from the start. The API answers the same for a wrong ID and a wrong email.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const auth = useAuth()
const api = useTicketsApi()

const id = ref('')
const email = ref('')
/** Signed in, the email is only asked for when the booking isn't one of the account's. */
const askEmail = ref(false)
const needEmail = computed(() => askEmail.value || !auth.signedIn.value)
const err = reactive({ id: '', email: '', form: '' })
const busy = ref(false)
const emailField = ref<HTMLInputElement | null>(null)
const idField = ref<HTMLInputElement | null>(null)
/** The shortest ID there is. */
const SIZE = 6

/** As it is printed: upper case, letters and digits only (a pasted "#7q4 mx2" is fine). */
const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24)
const onId = (e: Event) => { const el = e.target as HTMLInputElement; id.value = clean(el.value); el.value = id.value; err.id = ''; err.form = '' }

const find = async () => {
  Object.assign(err, { id: '', email: '', form: '' })
  if (id.value.length < SIZE) { err.id = t('booking.err.id'); idField.value?.focus(); return }
  const mail = email.value.trim().toLowerCase()
  if (needEmail.value && !isEmail(mail)) { err.email = t('auth.err.email'); emailField.value?.focus(); return }
  busy.value = true
  try {
    const order = await api.find(id.value, needEmail.value ? mail : '')
    await navigateTo(localePath(`/orders/${order.id}`))
  } catch (e) {
    if (isApiError(e) && e.code === 'BOOKING_EMAIL_REQUIRED') {
      askEmail.value = true
      await nextTick()
      emailField.value?.focus()
    } else err.form = isApiError(e) && e.message ? e.message : t('booking.err.failed')
  } finally { busy.value = false }
}
const inputCls = 'mt-1.5 w-full min-w-0 rounded-card border bg-paper px-4 field-draw focus:outline-none'
</script>

<template>
  <section class="relative rounded-panel bg-surface shadow-soft ring-1 ring-line lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]" aria-labelledby="bf-h">
    <div class="min-w-0 p-6 sm:p-8">
      <TicketCheck class="h-8 w-8 text-brand-ink" :stroke-width="1.5" aria-hidden />
      <h2 id="bf-h" class="mt-3 font-display text-3xl font-semibold leading-tight">{{ t('booking.title') }}</h2>
      <p class="mt-2 max-w-prose text-mute">{{ t('booking.body') }}</p>
    </div>
    <!-- The stub: torn off below on a phone, to the right on a wide screen. -->
    <form class="relative min-w-0 border-t-[1.5px] border-dashed border-line p-6 sm:p-8 lg:border-l-[1.5px] lg:border-t-0" novalidate @submit.prevent="find">
      <div class="grid gap-4" :class="needEmail ? 'sm:grid-cols-2' : ''">
        <div class="min-w-0">
          <label for="bf-id" class="text-sm font-medium">{{ t('booking.id') }}</label>
          <input id="bf-id" ref="idField" :value="id" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" maxlength="30" placeholder="7Q4MX2" :class="[inputCls, 'py-2.5 font-mono text-2xl font-semibold uppercase tracking-[0.18em] placeholder:font-normal placeholder:text-mute/40', err.id ? 'border-bad' : 'border-line']" :aria-invalid="!!err.id" aria-describedby="bf-id-e" @input="onId" />
          <p v-if="err.id" id="bf-id-e" class="mt-1.5 text-sm text-bad" role="alert">{{ err.id }}</p>
        </div>
        <div v-if="needEmail" class="min-w-0">
          <label for="bf-email" class="text-sm font-medium">{{ t('booking.email') }}</label>
          <input id="bf-email" ref="emailField" v-model="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" enterkeyhint="go" maxlength="254" :class="[inputCls, 'py-3.5', err.email ? 'border-bad' : 'border-line']" :aria-invalid="!!err.email" aria-describedby="bf-email-e" @input="err.email = ''; err.form = ''" />
          <p v-if="err.email" id="bf-email-e" class="mt-1.5 text-sm text-bad" role="alert">{{ err.email }}</p>
        </div>
      </div>
      <p v-if="askEmail && !err.form" class="mt-3 text-sm text-mute" role="status">{{ t('booking.notYours') }}</p>
      <p v-if="err.form" class="mt-4 rounded-card bg-bad-tint p-3 text-sm text-bad [overflow-wrap:anywhere]" role="alert">{{ err.form }}</p>
      <div class="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <UiAppButton type="submit" size="lg" class="max-sm:w-full" :disabled="busy">{{ busy ? t('booking.opening') : t('booking.open') }} <ArrowRight class="h-4 w-4" aria-hidden /></UiAppButton>
        <p class="min-w-0 flex-1 basis-48 text-sm text-mute">{{ t('booking.where') }}</p>
      </div>
    </form>
  </section>
</template>
