import type { OrgRole } from '~/composables/useOrgNav'

/**
 * The role this person works with in the dashboard.
 *  - On their own organizer account they are the owner, and may preview what the other roles see.
 *  - On a team they were invited to, the role is the one the organizer gave them. No previewing.
 */
export function useOrgRole() {
  const auth = useAuth()
  const org = useOrganizer()
  const own = computed(() => !!auth.state.value.organizer)
  const membership = computed(() => (own.value ? null : auth.state.value.memberships[0] ?? null))
  const role = computed<OrgRole>(() => (membership.value ? (membership.value.role.toLowerCase() as OrgRole) : org.value.role))
  /** The organizer this dashboard is for: their own brand, or the team they joined. */
  const workspaceName = computed(() => auth.state.value.organizer?.display_name ?? membership.value?.organizer_name ?? '')
  return { role, own, membership, workspaceName }
}
