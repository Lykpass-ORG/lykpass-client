/**
 * Saved events follow the session. On sign-in, what was saved on this device moves into the account
 * and the account's list fills the hearts; on sign-out the account's list is forgotten.
 * Runs after persist.client.ts (plugins load by name), which has read the device's list by then.
 */
export default defineNuxtPlugin(() => {
  const auth = useAuth()
  const saved = useSavedEvents()
  watch(() => (auth.state.value.ready && auth.signedIn.value ? auth.state.value.user?.id ?? null : null), () => { void saved.sync() }, { immediate: true })
})
