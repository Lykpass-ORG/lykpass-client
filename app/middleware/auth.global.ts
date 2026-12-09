/**
 * Who may open what:
 *  - /organizer/**           signed in, with an organizer profile of their own or a team they joined
 *                            (otherwise → sign in / onboarding)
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
    const wantsOrganizer = auth.isOrganizer.value || to.query.as === 'organizer' || stripLocale(next).startsWith('/organizer')
    if (wantsOrganizer) return navigateTo(auth.hasWorkspace.value ? next || localePath('/organizer') : onboarding, { replace: true })
    return navigateTo(next || localePath('/'), { replace: true })
  }

  if (!auth.signedIn.value) return navigateTo({ path: localePath('/auth/login'), query: { as: 'organizer', next: to.fullPath } }, { replace: true })
  if (path === '/organizer/onboarding') return auth.onboarded.value ? navigateTo(localePath('/organizer'), { replace: true }) : undefined
  if (!auth.hasWorkspace.value) return navigateTo(onboarding, { replace: true })
})
