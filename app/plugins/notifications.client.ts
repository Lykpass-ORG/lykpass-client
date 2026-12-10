/** Notifications follow the session: live while someone is signed in, gone the moment they are not. */
export default defineNuxtPlugin((nuxt) => {
  const auth = useAuth()
  const notifications = useNotifications()
  const { locale } = nuxt.$i18n
  // Keyed on the account, so switching accounts in another tab starts again for the new one.
  watch(() => (auth.state.value.ready && auth.signedIn.value ? auth.state.value.user?.id ?? null : null), (id) => {
    notifications.stop()
    if (id) notifications.start()
  }, { immediate: true })
  watch(() => unref(locale), () => notifications.relocalize())
  // Each organizer has its own bell.
  watch(() => auth.activeWorkspace.value?.organizer_id ?? null, () => notifications.rescope())
})
