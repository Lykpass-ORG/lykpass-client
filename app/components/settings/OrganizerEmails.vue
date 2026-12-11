<script setup lang="ts">
import { Mail, MailX } from 'lucide-vue-next'
import type { ApiEmailSubscription } from '~/utils/api'

/**
 * Organizers whose marketing emails this account gets or has left, each with its own switch, and one
 * button to leave them all. `quiet`: nothing at all is shown when there are none.
 */
defineProps<{ quiet?: boolean }>()
const { t } = useI18n()
const auth = useAuth()
const api = useMarketingApi()
const toast = useToast()
const { confirm } = useConfirm()
const items = ref<ApiEmailSubscription[] | null>(null)
const failed = ref(false)
const load = async () => {
  failed.value = false
  if (!auth.signedIn.value) { items.value = null; return }
  try { items.value = await api.subscriptions() } catch { failed.value = true }
}
onMounted(async () => { try { await auth.restore() } catch { /* signed out then */ } await load() })
watch(() => auth.signedIn.value, load)
const some = computed(() => items.value?.some((i) => i.subscribed))
const busy = ref<string | null>(null)
const change = async (id: string, run: () => Promise<ApiEmailSubscription[]>) => {
  busy.value = id
  try { items.value = await run() } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) } finally { busy.value = null }
}
const toggle = async (i: ApiEmailSubscription) => {
  if (busy.value) return
  const { id, name } = i.organizer
  if (i.subscribed) {
    if (await confirm({ icon: MailX, tone: 'bad', title: t('mkt.manage.leaveTitle', { name }), body: t('mkt.manage.ticketsStay'), confirmLabel: t('mkt.manage.leave') })) await change(id, () => api.optOut(id))
    return
  }
  // Switching on is a yes like any other: the same sentence, kept as its proof.
  let text = ''
  try { text = (await api.consent(id)).text } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }); return }
  if (await confirm({ icon: Mail, tone: 'neutral', title: t('mkt.signup.title', { name }), body: text, confirmLabel: t('mkt.signup.submit') })) await change(id, () => api.optIn(id))
}
const leaveAll = async () => {
  if (await confirm({ icon: MailX, tone: 'bad', title: t('mkt.account.allTitle'), body: t('mkt.manage.ticketsStay'), confirmLabel: t('mkt.account.all') })) await change('all', () => api.optOut())
}
</script>

<template>
  <section v-if="auth.signedIn.value && (items?.length || !quiet)" class="mt-8" aria-labelledby="org-mails">
    <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div class="min-w-0 flex-1 basis-64"><h3 id="org-mails" class="font-display text-2xl font-semibold">{{ t('mkt.account.title') }}</h3><p class="mt-1 text-sm text-mute">{{ t('mkt.account.body') }}</p></div>
      <UiAppButton v-if="some && items!.length > 1" variant="soft" :disabled="!!busy" @click="leaveAll">{{ t('mkt.account.all') }}</UiAppButton>
    </div>
    <p v-if="failed" class="mt-4 rounded-card bg-bad-tint p-4 text-sm text-bad" role="alert">{{ t('auth.err.network') }} <button type="button" class="font-semibold underline" @click="load">{{ t('common.retry') }}</button></p>
    <div v-else-if="!items" class="skel mt-4 h-16 rounded-card" aria-busy="true" />
    <p v-else-if="!items.length" class="mt-4 rounded-card bg-surface p-4 text-sm text-mute ring-1 ring-line">{{ t('mkt.account.none') }}</p>
    <ul v-else class="mt-4 divide-y divide-line overflow-hidden rounded-card bg-surface ring-1 ring-line">
      <li v-for="i in items" :key="i.organizer.id" class="flex items-center justify-between gap-4 px-4 py-3.5">
        <UiOrgMark :src="i.organizer.logo_url" :name="i.organizer.name" class="h-10 w-10 rounded-ctl font-display text-lg" />
        <div class="min-w-0 flex-1"><p class="[overflow-wrap:anywhere] font-semibold">{{ i.organizer.name }}</p><p class="text-sm text-mute">{{ t(i.subscribed ? 'mkt.people.since' : 'mkt.people.left', { date: fmtDate(i.since, { day: 'numeric', month: 'short', year: 'numeric' }) }) }}</p></div>
        <button type="button" role="switch" :aria-checked="i.subscribed" :aria-label="i.organizer.name" :aria-busy="busy === i.organizer.id || undefined" class="relative h-8 w-[3.25rem] shrink-0 rounded-full transition-colors duration-300 before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']" :class="i.subscribed ? 'bg-ok' : 'bg-line'" @click="toggle(i)"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ease-expo" :class="i.subscribed ? 'translate-x-5' : ''" /></button>
      </li>
    </ul>
  </section>
</template>
