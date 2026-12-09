import type { ApiMembership, ApiTeam, ApiTeamMember, InvitationPreview, TeamInviteInput, TeamRole } from '~/utils/api'

/** The organizer's team, straight from the API. Messages come back already translated. */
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
      await auth.loadMemberships()
      return res
    },
  }
}
