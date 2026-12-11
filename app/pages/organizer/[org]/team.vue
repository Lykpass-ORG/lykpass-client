<script setup lang="ts">
import { Check, LogOut, Plus, RefreshCw, Send, ShieldCheck, Trash2, UserRoundCog, UserRoundPlus, UserRoundX, UsersRound, X } from 'lucide-vue-next'
import { orgRoles, roleBlurb, roleLabel, type OrgRole } from '~/composables/useOrgNav'
import type { ApiTeamMember, TeamRole } from '~/utils/api'

// The organizer's real team: who is on it, what each person can open, and invitations still waiting.
definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.team')} · Lykpass` }))
const api = useTeam()
const toast = useToast()
const { confirm, open: asking } = useConfirm()
const org = useOrganizer()
const { own, workspace, workspaceName, canManageTeam } = useOrgRole()
const leaveTeam = useLeaveTeam()

const lower = (r: TeamRole) => r.toLowerCase() as OrgRole
const apiRoles: TeamRole[] = ['OWNER', 'MANAGER', 'DOOR']
const roleOpts = computed(() => apiRoles.map((r) => ({ value: r, label: roleLabel(lower(r)), hint: roleBlurb(lower(r)) })))
const day = (d: string | null) => (d ? fmtDate(d, { day: 'numeric', month: 'short' }) : '')
const failToast = (e: unknown) => toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })

/* ---- the list ---- */
const members = ref<ApiTeamMember[] | null>(null)
const max = ref(50)
const loadFailed = ref(false)
const load = async () => {
  loadFailed.value = false
  try { const team = await api.list(); members.value = team.members; max.value = team.max_members } catch { loadFailed.value = true }
}
// Loads for whoever may manage this team, and again when they switch to another organizer.
watch([() => workspace.value?.organizer_id, canManageTeam], () => { members.value = null; if (canManageTeam.value) void load() }, { immediate: true })
const leave = () => { if (workspace.value && !working.value) void leaveTeam(workspace.value) }
const auth = useAuth()
// Your own row follows the avatar you have right now, even if you changed it a moment ago.
const avatarOf = (m: ApiTeamMember) => (m.is_you ? auth.state.value.user?.avatar ?? m.avatar : m.avatar) ?? null
const full = computed(() => (members.value?.length ?? 0) >= max.value)
const replace = (m: ApiTeamMember) => { members.value = (members.value ?? []).map((x) => (x.id === m.id ? m : x)) }
const meta = (m: ApiTeamMember) => {
  if (m.is_account_owner) return t('org.team.accountOwner')
  if (m.status === 'ACTIVE') return t('org.team.meta.joined', { date: day(m.joined_at) })
  if (m.status === 'EXPIRED') return t('org.team.meta.expired', { date: day(m.invited_at) })
  return t('org.team.meta.invited', { date: day(m.invited_at), until: day(m.invite_expires_at) })
}

/* ---- per-person actions: each saves on its own ---- */
const working = ref('')
const setRole = async (m: ApiTeamMember, role: TeamRole) => {
  if (role === m.role || working.value) return
  if (!(await confirm({ icon: UserRoundCog, tone: 'neutral', title: t('confirm.team.role.title', { name: m.name, role: roleLabel(lower(role)) }), body: roleBlurb(lower(role)), confirmLabel: t('confirm.team.role.action') }))) return
  const before = m.role
  working.value = m.id
  replace({ ...m, role }) // show it straight away; put it back if the save fails
  try { const res = await api.setRole(m.id, role); replace(res.data); toast.push(res.message) } catch (e) { replace({ ...m, role: before }); failToast(e) } finally { working.value = '' }
}
const resend = async (m: ApiTeamMember) => {
  if (working.value) return
  if (!(await confirm({ icon: Send, tone: 'neutral', title: t('confirm.team.resend.title', { name: m.name }), body: t('confirm.team.resend.body', { email: m.email }), confirmLabel: t('org.team.resend') }))) return
  working.value = m.id
  try { const res = await api.resend(m.id); replace(res.data); toast.push(res.message) } catch (e) { failToast(e) } finally { working.value = '' }
}
// Kept after the dialog closes so its text doesn't change while it fades out.
const leaving = ref<ApiTeamMember | null>(null)
const confirmOpen = ref(false)
const askRemove = (m: ApiTeamMember) => { leaving.value = m; confirmOpen.value = true }
const removing = ref(false)
const remove = async () => {
  const m = leaving.value
  if (!m) return
  removing.value = true
  try {
    const res = await api.remove(m.id)
    members.value = (members.value ?? []).filter((x) => x.id !== m.id)
    toast.push(res.message)
  } catch (e) {
    failToast(e)
    if (isApiError(e) && e.code === 'TEAM_MEMBER_NOT_FOUND') void load() // someone else already removed them
  } finally { removing.value = false; confirmOpen.value = false }
}

/* ---- invite ---- */
const dlg = ref(false)
const sheet = ref<HTMLElement | null>(null)
useFocusTrap(sheet, dlg)
const inv = reactive({ name: '', email: '', role: 'DOOR' as TeamRole })
const { fields, form, reset, fail } = useFormErrors()
const sending = ref(false)
const openInvite = () => { Object.assign(inv, { name: '', email: '', role: 'DOOR' }); reset(); dlg.value = true }
// While the "send this invitation?" question is up, Escape and the backdrop answer that, not the form.
const closeInvite = () => { if (!sending.value && !asking.value) dlg.value = false }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeInvite() }
watch(dlg, (v) => { if (v) document.addEventListener('keydown', onKey); else document.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
const send = async () => {
  reset()
  const email = inv.email.trim().toLowerCase()
  if (inv.name.trim().length < 2) fields.value.name = t('org.team.err.name')
  if (!isEmail(email)) fields.value.email = t('org.team.err.email')
  else if (members.value?.some((m) => m.email.toLowerCase() === email)) fields.value.email = t('org.team.err.exists')
  if (Object.keys(fields.value).length) return
  if (!(await confirm({ icon: UserRoundPlus, tone: 'neutral', title: t('confirm.team.invite.title', { name: inv.name.trim() }), body: t('confirm.team.invite.body', { email, role: roleLabel(lower(inv.role)) }), confirmLabel: t('org.team.sendInvite') }))) return
  sending.value = true
  try {
    const res = await api.invite({ name: inv.name.trim(), email, role: inv.role })
    members.value = [...(members.value ?? []), res.data]
    dlg.value = false
    toast.push(res.message)
  } catch (e) {
    fail(e)
    // "Already on the team" is about the email, so it belongs under that field.
    if (isApiError(e) && e.code === 'TEAM_MEMBER_EXISTS') { fields.value = { email: e.message }; form.value = ''; void load() }
  } finally { sending.value = false }
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-8">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h2 class="font-display text-3xl font-semibold">{{ t('org.nav.team') }}</h2>
        <p class="mt-1 text-mute">{{ t('org.team.intro') }}</p>
      </div>
      <UiAppButton v-if="canManageTeam" class="w-full sm:w-auto" :disabled="!members || full" @click="openInvite"><Plus class="h-4 w-4" aria-hidden /> {{ t('org.team.invite') }}</UiAppButton>
    </header>

    <!-- A manager or door-staff member: owners manage who is on the team. -->
    <section v-if="!canManageTeam" class="rounded-card bg-surface ring-1 ring-sep p-6 text-center">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-surface text-mute ring-1 ring-sep"><UsersRound class="h-5 w-5" aria-hidden /></span>
      <h3 class="mt-3 font-display text-lg font-semibold">{{ t('org.team.memberOnly.title') }}</h3>
      <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ t('org.team.memberOnly.body', { org: workspaceName }) }}</p>
    </section>

    <template v-else>
      <section aria-labelledby="mem-h">
        <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2 px-0.5">
          <h3 id="mem-h" class="font-display text-xl font-semibold">{{ t('org.team.members') }}</h3>
          <p v-if="members" class="tabular text-sm text-mute">{{ t('org.team.seats', { n: members.length, max }) }}</p>
        </div>

        <div v-if="loadFailed" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface ring-1 ring-sep p-4 text-sm" role="alert">
          <span>{{ t('org.team.loadError') }}</span>
          <UiAppButton variant="soft" @click="load"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('org.team.retry') }}</UiAppButton>
        </div>

        <ul v-else-if="members" class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(m, i) in members" :key="m.id" class="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 py-3.5" :class="i ? 'border-t border-sep' : ''">
            <!-- A joined member shows their avatar; an invitation is only an address, so it keeps a dashed initial. -->
            <UiAvatar v-if="avatarOf(m)" :avatar="avatarOf(m)" :name="m.name || m.email" class="h-10 w-10 text-sm" />
            <span v-else class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold" :class="m.status === 'ACTIVE' ? 'bg-tint-2 text-ink' : 'bg-surface text-mute ring-1 ring-dashed ring-line'" aria-hidden="true">{{ (m.name || m.email).slice(0, 1).toUpperCase() }}</span>
            <div class="min-w-0 flex-1 basis-48">
              <p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                <span class="min-w-0 truncate">{{ m.name }}</span>
                <span v-if="m.is_you" class="rounded-tag bg-ok-tint px-2 py-0.5 text-[0.7rem] font-semibold text-ok">{{ t('org.team.you') }}</span>
                <span v-if="m.status === 'INVITED'" class="rounded-tag bg-warn-tint px-2 py-0.5 text-[0.7rem] font-semibold text-warn">{{ t('org.team.invited') }}</span>
                <span v-else-if="m.status === 'EXPIRED'" class="rounded-tag bg-bad-tint px-2 py-0.5 text-[0.7rem] font-semibold text-bad">{{ t('org.team.expired') }}</span>
              </p>
              <p class="truncate text-sm text-mute" :title="m.email">{{ m.email }}</p>
              <p class="text-[0.8rem] text-mute">{{ meta(m) }}</p>
            </div>
            <!-- The account owner is fixed: it can't be demoted or removed, so a team never locks itself out. -->
            <div v-if="m.is_account_owner" class="w-full pl-[3.25rem] sm:w-auto sm:pl-0"><p class="inline-block rounded-ctl bg-surface px-3.5 py-2 text-sm font-semibold ring-1 ring-sep">{{ roleLabel('owner') }}</p></div>
            <!-- Yourself: nobody changes their own role by accident. Leaving is its own, deliberate step. -->
            <div v-else-if="m.is_you" class="flex w-full flex-wrap items-center gap-2 pl-[3.25rem] sm:w-auto sm:pl-0">
              <p class="inline-block rounded-ctl bg-surface px-3.5 py-2 text-sm font-semibold ring-1 ring-sep">{{ roleLabel(lower(m.role)) }}</p>
              <button type="button" class="inline-flex items-center gap-1.5 rounded-ctl px-3 py-2 text-sm font-semibold text-bad hover:bg-bad-tint active:bg-bad-tint max-sm:min-h-10" aria-haspopup="dialog" @click="leave"><LogOut class="h-4 w-4" aria-hidden /> {{ t('org.team.leave') }}</button>
            </div>
            <div v-else class="flex w-full items-center gap-2 pl-[3.25rem] sm:w-auto sm:pl-0">
              <div class="min-w-0 flex-1 sm:w-40 sm:flex-none" :class="working === m.id ? 'pointer-events-none opacity-60' : ''">
                <UiAppSelect :model-value="m.role" :options="roleOpts" :label="t('org.team.roleFor', { name: m.name })" size="sm" @update:model-value="(v: TeamRole) => setRole(m, v)" />
              </div>
              <button v-if="m.status !== 'ACTIVE'" type="button" class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-ctl bg-surface px-3 py-2 text-sm font-semibold ring-1 ring-sep hover:bg-tint active:bg-tint disabled:opacity-50 max-sm:min-h-10 max-sm:min-w-10" :disabled="!!working" :aria-label="t('org.team.resendFor', { name: m.name })" @click="resend(m)"><Send class="h-4 w-4" aria-hidden /> <span class="max-[380px]:sr-only">{{ t('org.team.resend') }}</span></button>
              <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-bad-tint hover:text-bad active:bg-bad-tint disabled:opacity-50 sm:h-9 sm:w-9" :disabled="!!working" aria-haspopup="dialog" :aria-label="m.status === 'ACTIVE' ? t('org.team.removeMember', { name: m.name }) : t('org.team.cancelInviteFor', { name: m.name })" @click="askRemove(m)"><Trash2 class="h-4 w-4" aria-hidden /></button>
            </div>
          </li>
          <li v-if="members.length === 1" class="border-t border-sep px-4 py-8 text-center">
            <p class="font-display text-lg font-semibold">{{ t('org.team.empty.title') }}</p>
            <p class="mx-auto mt-1 max-w-sm text-sm text-mute">{{ t('org.team.empty.body') }}</p>
            <UiAppButton class="mt-4" variant="soft" @click="openInvite"><Plus class="h-4 w-4" aria-hidden /> {{ t('org.team.inviteTitle') }}</UiAppButton>
          </li>
        </ul>

        <ul v-else class="overflow-hidden rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')">
          <li v-for="i in 3" :key="i" class="flex items-center gap-3 px-4 py-3.5" :class="i > 1 ? 'border-t border-sep' : ''"><span class="h-10 w-10 shrink-0 animate-pulse rounded-full bg-line" /><span class="flex-1 space-y-2"><span class="block h-4 w-36 animate-pulse rounded bg-line" /><span class="block h-3 w-52 max-w-full animate-pulse rounded bg-line" /></span></li>
        </ul>
        <p v-if="members && full" class="mt-3 rounded-card bg-warn-tint p-3 text-sm text-warn" role="status">{{ t('org.team.full', { max }) }}</p>
      </section>

      <section v-if="own" class="rounded-card bg-surface ring-1 ring-sep p-5" aria-labelledby="pv-h">
        <h3 id="pv-h" class="flex items-center gap-2 font-display text-lg font-semibold"><ShieldCheck class="h-4 w-4 shrink-0 text-brand-ink" aria-hidden /> {{ t('org.team.previewTitle') }}</h3>
        <p class="mt-1 text-sm text-mute">{{ t('org.team.previewText') }}</p>
        <div class="mt-3 flex max-w-full rounded-panel bg-surface p-1 ring-1 ring-sep sm:inline-flex" role="radiogroup" :aria-label="t('org.team.previewRole')">
          <button v-for="r in orgRoles" :key="r" type="button" role="radio" :aria-checked="org.role === r" class="min-w-0 flex-1 rounded-ctl px-2 py-2 text-sm [overflow-wrap:anywhere] max-sm:min-h-10 sm:flex-none sm:px-4 font-semibold transition-[color,background-color,border-color,opacity,transform]" :class="org.role === r ? 'bg-pick text-on-pick' : 'text-mute hover:text-ink'" @click="org.role = r">{{ roleLabel(r) }}</button>
        </div>
        <p class="mt-2 text-sm">{{ roleBlurb(org.role) }}</p>
      </section>
    </template>

    <Teleport to="body">
      <Transition name="sheet">
        <div v-if="dlg" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-labelledby="iv-h" aria-describedby="iv-s">
          <div class="absolute inset-0 bg-night/45" aria-hidden="true" @click="closeInvite" />
          <div ref="sheet" tabindex="-1" class="sheet-panel absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-panel bg-surface shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:max-h-none sm:w-[28rem] sm:rounded-panel">
            <div class="flex items-start justify-between gap-3 p-5 pb-0 sm:p-6 sm:pb-0">
              <div class="min-w-0"><h2 id="iv-h" class="font-display text-2xl font-semibold">{{ t('org.team.inviteTitle') }}</h2><p id="iv-s" class="mt-1 text-sm text-mute">{{ t('org.team.inviteSub') }}</p></div>
              <button type="button" class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint hover:bg-tint-2 active:bg-tint-2 sm:h-9 sm:w-9" :aria-label="t('common.close')" @click="closeInvite"><X class="h-4 w-4" aria-hidden /></button>
            </div>
            <form class="flex min-h-0 flex-1 flex-col" novalidate @submit.prevent="send">
              <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 sm:p-6">
                <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
                <UiAppField v-model="inv.name" :label="t('org.team.name')" autocomplete="off" :maxlength="120" :error="fields.name" data-autofocus />
                <UiAppField v-model="inv.email" :label="t('org.team.email')" type="email" inputmode="email" autocomplete="off" :maxlength="320" :error="fields.email" />
                <div>
                  <p id="iv-r" class="text-sm font-semibold">{{ t('org.team.role') }}</p>
                  <div class="mt-1.5 space-y-2" role="radiogroup" aria-labelledby="iv-r">
                    <button v-for="o in roleOpts" :key="o.value" type="button" role="radio" :aria-checked="inv.role === o.value" class="flex w-full items-start gap-3 rounded-card border bg-paper px-4 py-3 text-left transition-[border-color,box-shadow]" :class="inv.role === o.value ? 'border-ink bg-tint' : 'border-line hover:border-mute/40'" @click="inv.role = o.value">
                      <span class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border" :class="inv.role === o.value ? 'border-pick bg-pick text-on-pick' : 'border-line'"><Check v-if="inv.role === o.value" class="h-3.5 w-3.5" aria-hidden /></span>
                      <span class="min-w-0"><span class="block font-semibold">{{ o.label }}</span><span class="block text-sm text-mute">{{ o.hint }}</span></span>
                    </button>
                  </div>
                  <!-- Mirrors MAX_LEAD_ORGANIZERS in the API, which enforces it. -->
                  <p class="mt-2 text-[0.85rem] text-mute">{{ t('org.team.leadLimit', { max: 5 }) }}</p>
                </div>
              </div>
              <div class="flex gap-3 border-t border-sep px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:p-6">
                <UiAppButton variant="soft" block :disabled="sending" @click="closeInvite">{{ t('common.cancel') }}</UiAppButton>
                <UiAppButton type="submit" block :disabled="sending">{{ sending ? t('auth.working') : t('org.team.sendInvite') }}</UiAppButton>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <UiConfirmDialog
      v-model:open="confirmOpen" :icon="UserRoundX" :busy="removing"
      :title="t(leaving?.status === 'ACTIVE' ? 'org.team.confirm.removeTitle' : 'org.team.confirm.cancelTitle', { name: leaving?.name ?? '' })"
      :body="leaving?.status === 'ACTIVE' ? t('org.team.confirm.removeBody') : t('org.team.confirm.cancelBody')"
      :confirm-label="leaving?.status === 'ACTIVE' ? t('org.team.confirm.removeAction') : t('org.team.confirm.cancelAction')"
      :cancel-label="t('org.team.confirm.keep')" @confirm="remove" />
  </div>
</template>
