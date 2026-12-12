import type { OrgRole } from '~/composables/useOrgNav'

/**
 * The organizer this person is working in right now, and what they may do there.
 *  - In their own organizer account they are the owner, and may preview what the other roles see.
 *  - In a team they joined, the role is the one they were given. The API enforces it; this only
 *    decides what to show.
 */
export function useOrgRole() {
  const auth = useAuth()
  const org = useOrganizer()
  const workspace = auth.activeWorkspace
  /** Working in the organizer account they own (also true before the list of organizers has loaded). */
  const own = computed(() => (workspace.value ? workspace.value.is_account_owner : !!auth.state.value.organizer))
  const role = computed<OrgRole>(() => (own.value || !workspace.value ? org.value.role : (workspace.value.role.toLowerCase() as OrgRole)))
  const can = (permission: string) => own.value || !!workspace.value?.permissions.includes(permission)
  const canManageTeam = computed(() => can('team.manage'))
  /**
   * The profile (and the organizer emails) belong to the account behind the organizer: nobody on a team edits
   * them, whatever their role. `auth.state.organizer` is always one this person owns, so in a team they joined
   * it is a different organizer from the one on screen.
   */
  const editsProfile = computed(() => own.value && role.value === 'owner')
  const workspaceName = computed(() => workspace.value?.organizer_name ?? auth.state.value.organizer?.display_name ?? '')
  return { role, own, workspace, workspaceName, can, canManageTeam, editsProfile }
}
