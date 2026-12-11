import { homeFor, roleLabel, routeAllowed, splitOrgPath, withOrg } from '~/composables/useOrgNav'

/**
 * Who may open what:
 *  - /organizer/<id>/**      signed in, with an organizer profile of their own or a team they joined
 *                            (otherwise → sign in / onboarding), in an organizer they belong to,
 *                            and only the pages their role in that organizer allows.
 *                            The address decides which organizer is worked in.
 *  - /organizer, /organizer/payouts, ...   (no organizer named: "Create event" links, old bookmarks,
 *                            links in emails) → the same page of the organizer being worked in
 *  - /organizer/onboarding   signed in, onboarding not finished yet
 *  - /auth/**                signed out only (someone already signed in goes where they belong)
 * These pages render in the browser only (see routeRules), where the stored session lives.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return
  const path = stripLocale(to.path)
  const inOrganizer = path === '/organizer' || path.startsWith('/organizer/')
  const inAuth = path.startsWith('/auth/')
  if (!inOrganizer && !inAuth) return

  const auth = useAuth()
  const localePath = useLocalePath()
  await auth.restore()
  const onboarding = localePath('/organizer/onboarding')

  if (inAuth) {
    if (!auth.signedIn.value) return
    // Already signed in: the sign-in screens have nothing to offer, so go where this person belongs.
    const next = safeNext(to.query.next)
    if (stripLocale(next).startsWith('/join')) return navigateTo(next, { replace: true }) // back to the invitation
    const wantsOrganizer = auth.isOrganizer.value || to.query.as === 'organizer' || /^\/organizer(?![\w-])/.test(stripLocale(next))
    if (wantsOrganizer) return navigateTo(auth.hasWorkspace.value ? next || localePath('/organizer') : onboarding, { replace: true })
    return navigateTo(next || localePath('/'), { replace: true })
  }

  if (!auth.signedIn.value) return navigateTo({ path: localePath('/auth/login'), query: { as: 'organizer', next: to.fullPath } }, { replace: true })
  if (path === '/organizer/onboarding') return auth.onboarded.value ? navigateTo(localePath('/organizer'), { replace: true }) : undefined
  if (!auth.hasWorkspace.value) return navigateTo(onboarding, { replace: true })

  const { t } = useNuxtApp().$i18n
  const { org, rel } = splitOrgPath(path)
  const belongs = (id: string) => auth.state.value.workspaces.some((w) => w.organizer_id === id)
  // The organizer to open when the address names none, or one this person can't open.
  const fallback = async () => {
    if (!auth.state.value.workspaces.length) await auth.loadWorkspaces() // a session stored before the list existed
    return auth.activeWorkspace.value?.organizer_id ?? auth.state.value.organizer?.id ?? null
  }
  // No `replace` here: the redirect then takes the place of the address asked for (a click pushes, a
  // reload replaces), so Back still returns to the page the person came from.
  const into = (id: string, page: string, keep = true) =>
    navigateTo({ path: localePath(withOrg(page, id)), query: keep ? to.query : undefined, hash: keep ? to.hash : undefined })

  if (!org) {
    const id = await fallback()
    return id ? into(id, rel) : navigateTo(onboarding)
  }
  // One spelling per organizer, so the address can be compared, shared and bookmarked.
  const named = /^\/organizer\/([^/?#]+)/.exec(path)?.[1]
  if (named && named !== org) return into(org, rel)
  if (!belongs(org)) {
    await auth.loadWorkspaces() // joined a moment ago, perhaps in another tab
    if (!belongs(org)) {
      useToast().push(t('org.workspace.noAccess'), { tone: 'warn' })
      const id = await fallback()
      return id && id !== org ? into(id, '/organizer', false) : navigateTo(localePath('/'))
    }
  }
  auth.enterWorkspace(org)

  // Decided before the page renders, so a page a role can't use is never shown, not even for a moment.
  const { role } = useOrgRole()
  if (!routeAllowed(rel, role.value)) {
    useToast().push(t('org.layout.roleBlocked', { role: roleLabel(role.value) }), { tone: 'warn' })
    return into(org, homeFor(role.value), false)
  }
})
