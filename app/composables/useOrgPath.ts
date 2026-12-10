import { splitOrgPath, withOrg } from '~/composables/useOrgNav'

type Target = string | { path: string; query?: Record<string, string | string[] | null | undefined>; hash?: string }

/**
 * Addresses inside the organizer dashboard, in the visitor's language and for the right organizer:
 * `orgPath('/organizer/payouts')` → "/fr/organizer/<id>/payouts".
 *
 * The organizer is the one in the current address (so every link on a page stays in that page's
 * organizer), else the one being worked in. Pass `org` to link into another one. Any path outside
 * the dashboard is localized as usual, so this can stand in for `localePath` anywhere.
 */
export function useOrgPath() {
  const localePath = useLocalePath()
  const route = useRoute()
  const auth = useAuth()
  const current = () => splitOrgPath(route.path).org ?? auth.activeWorkspace.value?.organizer_id ?? auth.state.value.organizer?.id ?? null
  return (to: Target, org?: string | null): string => {
    const id = org ?? current()
    return typeof to === 'string' ? localePath(withOrg(to, id)) : localePath({ ...to, path: withOrg(to.path, id) })
  }
}
