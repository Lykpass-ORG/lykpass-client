<script setup lang="ts">
import { ArrowRight, LogOut } from 'lucide-vue-next'
import { homeFor, roleLabel, type OrgRole } from '~/composables/useOrgNav'
import type { ApiWorkspace } from '~/utils/api'

// Teams this person was invited to: open one, or leave it. Their own organizer account is not listed.
const { t } = useI18n()
const auth = useAuth()
const localePath = useLocalePath()
const toast = useToast()
const leave = useLeaveTeam()
const teams = computed(() => auth.state.value.workspaces.filter((w) => !w.is_account_owner))
const active = computed(() => auth.activeWorkspace.value?.organizer_id)
const lower = (w: ApiWorkspace) => w.role.toLowerCase() as OrgRole
const busy = ref('')
const open = async (w: ApiWorkspace) => {
  auth.switchWorkspace(w.organizer_id)
  toast.push(t('org.workspace.switched', { org: w.organizer_name, role: roleLabel(lower(w)) }))
  await navigateTo(localePath(homeFor(lower(w))))
}
const go = async (w: ApiWorkspace) => { busy.value = w.organizer_id; try { await leave(w) } finally { busy.value = '' } }
</script>

<template>
  <section v-if="teams.length" class="mt-8" aria-labelledby="teams-h">
    <h3 id="teams-h" class="font-display text-xl font-semibold">{{ t('settings.teams.title') }}</h3>
    <p class="mt-1 text-sm text-mute">{{ t('settings.teams.sub') }}</p>
    <ul class="mt-3 overflow-hidden rounded-card bg-surface ring-1 ring-sep">
      <li v-for="(w, i) in teams" :key="w.organizer_id" class="flex flex-wrap items-center gap-3 px-4 py-3.5" :class="i ? 'border-t border-sep' : ''">
        <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint-2 text-sm font-semibold text-brand-ink" aria-hidden="true">{{ w.organizer_name.slice(0, 1).toUpperCase() }}</span>
        <div class="min-w-0 flex-1 basis-40">
          <p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold"><span class="min-w-0 truncate">{{ w.organizer_name }}</span><span v-if="active === w.organizer_id" class="rounded-tag bg-ok-tint px-2 py-0.5 text-[0.7rem] font-semibold text-ok">{{ t('org.workspace.current') }}</span></p>
          <p class="text-sm text-mute">{{ roleLabel(lower(w)) }}<template v-if="w.joined_at"> · {{ t('org.team.meta.joined', { date: fmtDate(w.joined_at, { day: 'numeric', month: 'short', year: 'numeric' }) }) }}</template></p>
        </div>
        <div class="flex w-full items-center gap-2 pl-[3.25rem] sm:w-auto sm:pl-0">
          <button v-if="active !== w.organizer_id" type="button" class="inline-flex items-center gap-1.5 rounded-ctl bg-surface px-3.5 py-2 text-sm font-semibold ring-1 ring-sep hover:bg-tint" @click="open(w)">{{ t('settings.teams.open') }} <ArrowRight class="h-4 w-4" aria-hidden /></button>
          <button type="button" class="inline-flex items-center gap-1.5 rounded-ctl px-3.5 py-2 text-sm font-semibold text-bad hover:bg-bad-tint disabled:opacity-50" :disabled="!!busy" aria-haspopup="dialog" @click="go(w)"><LogOut class="h-4 w-4" aria-hidden /> {{ t('org.team.leave') }}</button>
        </div>
      </li>
    </ul>
  </section>
</template>
