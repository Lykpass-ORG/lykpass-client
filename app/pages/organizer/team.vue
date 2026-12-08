<script setup lang="ts">
import { Mail, Plus, Trash2, X, ShieldCheck } from 'lucide-vue-next'
import { orgRoles, roleBlurb, roleLabel, type OrgRole } from '~/composables/useOrgNav'
import type { TeamMember } from '~/composables/useOrganizer'

definePageMeta({ layout: 'organizer' })
const { t } = useI18n()
useHead(() => ({ title: `${t('org.nav.team')} · Lykpass` }))
const org = useOrganizer()
const toast = useToast()
const roleOpts = computed(() => orgRoles.map((r) => ({ value: r, label: roleLabel(r), hint: roleBlurb(r) })))
// The seeded owner is stored as "You"; show it in the active language. Other names are the user's own data.
const displayName = (m: TeamMember) => (m.id === 'm1' && m.name === 'You' ? t('org.team.you') : m.name)
const owners = computed(() => org.value.team.filter((m) => m.role === 'owner' && m.status === 'active'))
const lastOwner = (m: TeamMember) => m.role === 'owner' && m.status === 'active' && owners.value.length === 1

const setRole = (m: TeamMember, r: OrgRole) => {
  if (lastOwner(m) && r !== 'owner') { toast.push(t('org.team.toast.needOwner'), { tone: 'warn' }); return }
  m.role = r
}
const remove = (m: TeamMember) => {
  if (lastOwner(m)) { toast.push(t('org.team.toast.onlyOwner'), { tone: 'warn' }); return }
  const i = org.value.team.findIndex((x) => x.id === m.id)
  org.value.team.splice(i, 1)
  toast.push(m.status === 'invited' ? t('org.team.toast.inviteCancelled', { name: displayName(m) || m.email }) : t('org.team.toast.removed', { name: displayName(m) || m.email }), { action: { label: t('org.toast.undo'), run: () => { if (!org.value.team.some((x) => x.id === m.id)) org.value.team.splice(Math.min(i, org.value.team.length), 0, m) } } })
}

const dlg = ref(false)
const inv = reactive({ name: '', email: '', role: 'door' as OrgRole })
const touched = ref(false)
const err = computed(() => {
  if (inv.name.trim().length < 2) return t('org.team.err.name')
  if (!/^\S+@\S+\.\S+$/.test(inv.email.trim())) return t('org.attendees.err.email')
  if (org.value.team.some((m) => m.email.toLowerCase() === inv.email.trim().toLowerCase())) return t('org.team.err.exists')
  return ''
})
const open = () => { Object.assign(inv, { name: '', email: '', role: 'door' }); touched.value = false; dlg.value = true }
const send = () => {
  touched.value = true
  if (err.value) return
  org.value.team.push({ id: `m${Date.now()}`, name: inv.name.trim(), email: inv.email.trim(), role: inv.role, status: 'invited' })
  dlg.value = false
  toast.push(t('org.team.toast.invited', { email: inv.email.trim(), role: t(`org.roles.${inv.role}.asRole`) }))
}
const accept = (m: TeamMember) => { m.status = 'active' }
const inputCls = 'mt-1.5 w-full rounded-[14px] border border-line bg-paper px-4 py-3 focus:border-brand focus:outline-none'
</script>

<template>
  <div class="max-w-3xl space-y-8">
    <header class="flex flex-wrap items-end justify-between gap-4"><div><h2 class="font-display text-3xl font-bold tracking-tight">{{ t('org.nav.team') }}</h2><p class="mt-1 text-mute">{{ t('org.team.intro') }}</p></div><UiAppButton @click="open"><Plus class="h-4 w-4" aria-hidden /> {{ t('org.team.invite') }}</UiAppButton></header>

    <section class="rounded-[20px] bg-grp p-5" aria-labelledby="pv-h">
      <h3 id="pv-h" class="flex items-center gap-2 font-display text-lg font-bold"><ShieldCheck class="h-4 w-4 text-brand-ink" aria-hidden /> {{ t('org.team.previewTitle') }}</h3>
      <p class="mt-1 text-sm text-mute">{{ t('org.team.previewText') }}</p>
      <div class="mt-3 inline-flex rounded-full bg-surface p-1 ring-1 ring-sep" role="radiogroup" :aria-label="t('org.team.previewRole')"><button v-for="r in orgRoles" :key="r" type="button" role="radio" :aria-checked="org.role === r" class="rounded-full px-4 py-2 text-sm font-semibold transition-all" :class="org.role === r ? 'bg-night text-white' : 'text-mute hover:text-ink'" @click="org.role = r">{{ roleLabel(r) }}</button></div>
      <p class="mt-2 text-sm">{{ roleBlurb(org.role) }}</p>
    </section>

    <section aria-labelledby="mem-h"><h3 id="mem-h" class="mb-3 px-0.5 font-display text-xl font-bold">{{ t('org.team.members') }}</h3>
      <ul class="overflow-hidden rounded-[20px] bg-grp">
        <li v-for="(m, i) in org.team" :key="m.id" class="flex flex-wrap items-center gap-3 px-4 py-3.5" :class="i ? 'border-t border-sep' : ''">
          <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint-2 text-sm font-bold text-brand-ink" aria-hidden="true">{{ (displayName(m) || m.email).slice(0, 1).toUpperCase() }}</span>
          <div class="min-w-0 flex-1"><p class="flex items-center gap-2 font-semibold"><span class="truncate">{{ displayName(m) }}</span><span v-if="m.status === 'invited'" class="rounded-full bg-warn-tint px-2 py-0.5 text-[0.7rem] font-semibold text-warn">{{ t('org.team.invited') }}</span></p><p class="truncate text-sm text-mute">{{ m.email }}</p></div>
          <div class="w-44"><UiAppSelect :model-value="m.role" :options="roleOpts" :label="t('org.team.role')" size="sm" @update:model-value="(v: OrgRole) => setRole(m, v)" /></div>
          <button v-if="m.status === 'invited'" type="button" class="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-2 text-sm font-semibold ring-1 ring-sep hover:bg-tint" @click="accept(m)"><Mail class="h-4 w-4" aria-hidden /> {{ t('org.team.markAccepted') }}</button>
          <button type="button" class="grid h-9 w-9 place-items-center rounded-full text-mute hover:bg-bad-tint hover:text-bad" :aria-label="t('org.team.removeMember', { name: displayName(m) || m.email })" @click="remove(m)"><Trash2 class="h-4 w-4" aria-hidden /></button>
        </li>
      </ul>
    </section>

    <Teleport to="body">
      <Transition name="sheet"><div v-if="dlg" class="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-labelledby="iv-h">
        <div class="absolute inset-0 bg-night/45" aria-hidden="true" @click="dlg = false" />
        <div class="sheet-panel absolute inset-x-0 bottom-0 rounded-t-[28px] bg-surface p-5 shadow-lift sm:inset-y-3 sm:left-auto sm:right-3 sm:w-[28rem] sm:rounded-[28px] sm:p-6">
          <div class="flex items-start justify-between gap-3"><h2 id="iv-h" class="font-display text-2xl font-bold">{{ t('org.team.inviteTitle') }}</h2><button type="button" class="grid h-9 w-9 place-items-center rounded-full bg-tint hover:bg-tint-2" :aria-label="t('common.close')" @click="dlg = false"><X class="h-4 w-4" aria-hidden /></button></div>
          <div class="mt-4 space-y-3"><div><label for="in-n" class="text-sm font-semibold">{{ t('org.team.name') }}</label><input id="in-n" v-model="inv.name" data-autofocus :class="inputCls" /></div><div><label for="in-e" class="text-sm font-semibold">{{ t('org.guests.email') }}</label><input id="in-e" v-model="inv.email" type="email" :class="inputCls" /></div><div><label class="text-sm font-semibold">{{ t('org.team.role') }}</label><UiAppSelect v-model="inv.role" :options="roleOpts" :label="t('org.team.role')" class="mt-1.5" /></div></div>
          <p v-if="touched && err" class="mt-3 text-sm text-bad" role="alert">{{ err }}</p>
          <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = false">{{ t('common.cancel') }}</UiAppButton><UiAppButton block @click="send">{{ t('org.team.sendInvite') }}</UiAppButton></div>
        </div></div></Transition>
    </Teleport>
  </div>
</template>
