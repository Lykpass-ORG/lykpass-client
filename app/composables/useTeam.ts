import { LogOut } from 'lucide-vue-next'
import { homeFor, type OrgRole } from '~/composables/useOrgNav'
import type { ApiMembership, ApiTeam, ApiTeamMember, InvitationPreview, TeamInviteInput, TeamRole } from '~/utils/api'

/** The team of the organizer being worked in, straight from the API. Messages come back already translated. */
export function useTeam() {
  const api = useApi()
  const auth = useAuth()
  return {
    list: async () => (await api.get<ApiTeam>('/organizers/me/team', true)).data,
    invite: (input: TeamInviteInput) => api.post<ApiTeamMember>('/organizers/me/team/invitations', input, true),
    resend: (id: string) => api.post<ApiTeamMember>(`/organizers/me/team/${id}/invitation`, undefined, true),
    setRole: (id: string, role: TeamRole) => api.patch<ApiTeamMember>(`/organizers/me/team/${id}`, { role }),
    remove: (id: string) => api.del<ApiTeamMember>(`/organizers/me/team/${id}`),
    /** What an invitation link is for. Public: works before signing in. */
    preview: async (token: string) => (await api.get<InvitationPreview>(`/organizers/invitations/${encodeURIComponent(token)}`)).data,
    accept: async (token: string) => {
      const res = await api.post<ApiMembership>('/organizers/invitations/accept', { token }, true)
      await auth.loadWorkspaces()
      return res
    },
  }
}

/** Leave a team you joined: asks first, then takes you somewhere you can still work. */
export function useLeaveTeam() {
  const auth = useAuth()
  const toast = useToast()
  const { confirm } = useConfirm()
  const { t } = useI18n()
  const localePath = useLocalePath()
  const orgPath = useOrgPath()
  return async (team: { organizer_id: string; organizer_name: string }) => {
    if (!(await confirm({ icon: LogOut, title: t('confirm.team.leave.title', { org: team.organizer_name }), body: t('confirm.team.leave.body'), confirmLabel: t('org.team.leave') }))) return false
    const wasActive = auth.activeWorkspace.value?.organizer_id === team.organizer_id
    try { toast.push((await auth.leaveWorkspace(team.organizer_id)).message) }
    catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }); return false }
    const next = auth.activeWorkspace.value
    if (!next) await navigateTo(localePath('/'), { replace: true })
    else if (wasActive) await navigateTo(orgPath(homeFor(next.is_account_owner ? 'owner' : (next.role.toLowerCase() as OrgRole)), next.organizer_id), { replace: true })
    return true
  }
}
