<script setup lang="ts">
import { LogIn, MailCheck, Search } from 'lucide-vue-next'

/*
 * My tickets, signed out. Tickets bought with an account are in it: sign in. For tickets bought without one,
 * "email me my links" (POST /orders/lookup) sends them to that address only and answers the same whether there
 * are any or not, so nobody learns who bought what. Orders already opened here are above (TicketsDevice).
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
  </div>
</template>
