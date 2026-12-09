<script setup lang="ts">
import { CalendarClock, LogOut, MailCheck, UsersRound } from 'lucide-vue-next'
import { homeFor, roleBlurb, roleLabel, type OrgRole } from '~/composables/useOrgNav'
import type { InvitationPreview } from '~/utils/api'
import { NETWORK_ERROR } from '~/utils/api'

// Where a team invitation email lands: see who invited you, sign in with the invited address, join.
definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const route = useRoute()
const localePath = useLocalePath()
const auth = useAuth()
const api = useTeam()
const toast = useToast()
const { confirm } = useConfirm()
useHead(() => ({ title: `${t('join.head')} · Lykpass`, meta: [{ name: 'robots', content: 'noindex' }] }))

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const invite = ref<InvitationPreview | null>(null)
const problem = ref('')
const loading = ref(true)
const check = async () => {
  loading.value = true
  problem.value = ''
  await auth.restore()
  if (!token.value) problem.value = t('join.invalid.missing')
  else {
    try { invite.value = await api.preview(token.value) }
    catch (e) { invite.value = null; problem.value = isApiError(e) && e.code !== NETWORK_ERROR && e.message ? e.message : t('join.invalid.network') }
  }
  loading.value = false
}
onMounted(check)

const role = computed(() => (invite.value?.role.toLowerCase() ?? 'door') as OrgRole)
const user = computed(() => (auth.signedIn.value ? auth.state.value.user : null))
/** The address is partly hidden ("a•••{'@'}example.com"), which is still enough to spot the wrong account early. */
const wrongAccount = computed(() => {
  const hint = invite.value?.email_hint
  const email = user.value?.email.toLowerCase()
  if (!hint || !email) return false
  return email[0] !== hint[0] || email.slice(email.indexOf('@')) !== hint.slice(hint.indexOf('@'))
})
// Come back here after signing in or creating the account.
const back = computed(() => ({ next: route.fullPath }))

const busy = ref(false)
const error = ref('')
const accept = async () => {
  if (!invite.value || !(await confirm({ icon: UsersRound, tone: 'neutral', title: t('join.title', { organizer: invite.value.organizer_name }), body: t('confirm.join.body', { role: roleLabel(role.value) }), confirmLabel: t('join.accept') }))) return
  busy.value = true
  error.value = ''
  try {
    const res = await api.accept(token.value)
    toast.push(res.message)
    // Straight into the team they just joined, on the page their role works from. Their own
    // organizer account (if they have one) stays one tap away in the switcher.
    auth.switchWorkspace(res.data.organizer_id)
    await navigateTo(localePath(homeFor(role.value)), { replace: true })
  } catch (e) {
    if (isApiError(e) && ['INVITATION_INVALID', 'INVITATION_EXPIRED'].includes(e.code)) { invite.value = null; problem.value = e.message }
    else error.value = isApiError(e) && e.code !== NETWORK_ERROR && e.message ? e.message : t('auth.err.network')
  } finally { busy.value = false }
}
const switchAccount = async () => {
  if (!(await confirm({ icon: LogOut, title: t('confirm.join.switchTitle'), body: t('confirm.join.switchBody', { email: user.value?.email ?? '' }), confirmLabel: t('auth.signOut') }))) return
  busy.value = true
  await auth.logout()
  await navigateTo({ path: localePath('/auth/login'), query: back.value })
}
</script>

<template>
  <div>
    <div v-if="loading" class="py-10 text-center" role="status">
      <span class="mx-auto block h-12 w-12 animate-pulse rounded-full bg-line" />
      <p class="mt-4 text-mute">{{ t('join.loading') }}</p>
    </div>

    <div v-else-if="!invite" class="text-center">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-bad-tint text-bad"><MailCheck class="h-[1.35rem] w-[1.35rem]" aria-hidden /></span>
      <h1 class="mt-5 font-display auth-title font-extrabold">{{ t('join.invalid.title') }}</h1>
      <p class="mt-2 text-mute" role="alert">{{ problem }}</p>
      <div class="mt-7 flex flex-col gap-2.5">
        <UiAppButton v-if="token" size="lg" block variant="soft" @click="check">{{ t('org.team.retry') }}</UiAppButton>
        <UiAppButton size="lg" block :to="localePath('/')">{{ t('join.invalid.home') }}</UiAppButton>
      </div>
    </div>

    <div v-else>
      <span class="grid h-12 w-12 place-items-center rounded-full bg-tint-2 text-brand-ink"><UsersRound class="h-[1.35rem] w-[1.35rem]" aria-hidden /></span>
      <h1 class="mt-5 font-display auth-title font-extrabold [overflow-wrap:anywhere]">{{ t('join.title', { organizer: invite.organizer_name }) }}</h1>
      <p class="mt-2 text-mute">{{ invite.invited_by ? t('join.sub', { inviter: invite.invited_by, role: roleLabel(role) }) : t('join.subPlain', { role: roleLabel(role) }) }}</p>

      <dl class="mt-6 divide-y divide-sep rounded-[20px] bg-grp">
        <div class="px-4 py-3.5"><dt class="font-semibold">{{ roleLabel(role) }}</dt><dd class="text-sm text-mute">{{ roleBlurb(role) }}</dd></div>
        <div class="flex items-center gap-2.5 px-4 py-3 text-sm text-mute"><CalendarClock class="h-4 w-4 shrink-0" aria-hidden /><dt class="sr-only">{{ t('join.head') }}</dt><dd>{{ t('join.expires', { date: fmtDate(invite.expires_at, { day: 'numeric', month: 'long' }) }) }}</dd></div>
      </dl>

      <p v-if="error" class="mt-4 rounded-2xl bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ error }}</p>

      <div v-if="user" class="mt-6 space-y-3">
        <p v-if="wrongAccount" class="rounded-2xl bg-warn-tint p-3.5 text-sm text-warn" role="status">{{ t('join.forEmail', { email: invite.email_hint }) }}</p>
        <UiAppButton v-if="!wrongAccount" size="lg" block :disabled="busy" @click="accept">{{ busy ? t('auth.working') : t('join.accept') }}</UiAppButton>
        <UiAppButton v-else size="lg" block :disabled="busy" @click="switchAccount">{{ t('join.switch') }}</UiAppButton>
        <p class="text-center text-sm text-mute"><UiAvatar :avatar="user.avatar" :name="user.full_name || user.email" class="mr-1.5 inline-grid h-6 w-6 align-middle text-[0.65rem]" /><span class="[overflow-wrap:anywhere]">{{ t('join.signedInAs', { email: user.email }) }}</span><template v-if="!wrongAccount"> · <button type="button" class="font-semibold text-ink underline decoration-brand decoration-2 underline-offset-4 hover:text-brand-ink disabled:opacity-50" :disabled="busy" @click="switchAccount">{{ t('join.switch') }}</button></template></p>
      </div>
      <div v-else class="mt-6 space-y-2.5">
        <p class="text-sm text-mute">{{ t('join.forEmail', { email: invite.email_hint }) }}</p>
        <UiAppButton size="lg" block :to="{ path: localePath('/auth/login'), query: back }">{{ t('join.signIn') }}</UiAppButton>
        <UiAppButton size="lg" block variant="soft" :to="{ path: localePath('/auth/signup'), query: back }">{{ t('join.create') }}</UiAppButton>
      </div>
    </div>
  </div>
</template>
