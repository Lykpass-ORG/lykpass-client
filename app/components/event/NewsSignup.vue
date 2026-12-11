<script setup lang="ts">
import { CircleCheck, Mail, MailX } from 'lucide-vue-next'
import type { ApiMarketingConsent } from '~/utils/api'

/**
 * "Email me about events by …", on an organizer's public page. The box is never ticked for anyone, and
 * the sentence beside it is the API's, word for word: it is kept as the proof of their yes. Signed in they
 * are subscribed at once; signed out, an email asks them to confirm first.
 */
const props = defineProps<{ organizerId: string; name: string }>()
const { t, locale } = useI18n()
const auth = useAuth()
const api = useMarketingApi()
const toast = useToast()
const { confirm } = useConfirm()
const { fields, form: formError, reset, fail } = useFormErrors()
const id = useId()

const consent = ref<ApiMarketingConsent | null>(null)
const load = async () => { try { consent.value = await api.consent(props.organizerId) } catch { consent.value = null } }
onMounted(async () => {
  try { await auth.restore() } catch { /* signed out then */ }
  await load()
  if (window.location.hash === '#news') nextTick(() => document.getElementById('news')?.scrollIntoView({ block: 'center' }))
})
watch([() => auth.signedIn.value, locale], () => { if (consent.value) void load() })

const email = ref('')
const accept = ref(false)
const tried = ref(false)
const busy = ref(false)
const sent = ref('')
const emailErr = computed(() => fields.value.email ?? (tried.value && !isEmail(email.value) ? t('auth.err.email') : ''))
const submit = async () => {
  tried.value = true
  reset()
  if (!accept.value || (!auth.signedIn.value && !isEmail(email.value))) return
  busy.value = true
  try {
    const r = await api.subscribe({ organizer_id: props.organizerId, accept: true, ...(auth.signedIn.value ? {} : { email: email.value.trim().toLowerCase() }) })
    if (r.status === 'SUBSCRIBED') await load()
    else sent.value = r.message
  } catch (e) { fail(e) } finally { busy.value = false }
}
const leave = async () => {
  if (!(await confirm({ icon: MailX, tone: 'bad', title: t('mkt.manage.leaveTitle', { name: props.name }), body: t('mkt.manage.ticketsStay'), confirmLabel: t('mkt.manage.leave') }))) return
  busy.value = true
  try { await api.optOut(props.organizerId); accept.value = false; tried.value = false; await load(); toast.push(t('mkt.manage.doneTitle')) } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) } finally { busy.value = false }
}
</script>

<template>
  <section v-if="consent" id="news" class="scroll-mt-24 rounded-panel bg-surface p-6 ring-1 ring-line sm:p-9" :aria-labelledby="`${id}-h`">
    <div class="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <div class="min-w-0">
        <h2 :id="`${id}-h`" class="text-balance font-display text-3xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-4xl">{{ t('mkt.signup.title', { name }) }}</h2>
        <p class="mt-2 max-w-md text-pretty text-mute">{{ t('mkt.signup.body') }}</p>
      </div>
      <div v-if="consent.subscribed" class="flex flex-wrap items-center gap-x-4 gap-y-3" role="status">
        <p class="flex min-w-0 flex-1 basis-56 items-start gap-2.5 font-medium"><CircleCheck class="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden /> <span class="min-w-0 [overflow-wrap:anywhere]">{{ t('mkt.signup.already', { email: auth.state.value.user?.email ?? '' }) }}</span></p>
        <UiAppButton variant="soft" :disabled="busy" @click="leave">{{ t('mkt.manage.leave') }}</UiAppButton>
      </div>
      <p v-else-if="sent" class="flex items-start gap-3 rounded-card bg-ok-tint p-4 text-ok" role="status"><Mail class="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> <span class="min-w-0 [overflow-wrap:anywhere]">{{ sent }}</span></p>
      <form v-else class="min-w-0 space-y-4" novalidate @submit.prevent="submit">
        <UiAppField v-if="!auth.signedIn.value" v-model="email" :label="t('checkout.email')" type="email" inputmode="email" autocomplete="email" :maxlength="254" :error="emailErr" />
        <div>
          <label class="flex cursor-pointer items-start gap-3 text-sm"><input v-model="accept" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" :aria-invalid="tried && !accept" :aria-describedby="`${id}-e`"> <span class="min-w-0 text-mute [overflow-wrap:anywhere]">{{ consent.text }}</span></label>
          <p v-if="tried && !accept" :id="`${id}-e`" class="mt-1.5 text-sm text-bad" role="alert">{{ t('mkt.signup.tick') }}</p>
        </div>
        <p v-if="formError" class="rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ formError }}</p>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2"><UiAppButton type="submit" size="lg" variant="night" class="max-sm:w-full" :disabled="busy">{{ busy ? t('auth.working') : t('mkt.signup.submit') }}</UiAppButton><NuxtLink :to="useLocalePath()('/legal/privacy-policy')" class="inline-flex min-h-10 items-center text-sm text-mute underline underline-offset-4 hover:text-ink">{{ t('checkout.privacyLink') }}</NuxtLink></div>
      </form>
    </div>
  </section>
</template>
