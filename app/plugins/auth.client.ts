/** Read the stored session as the app starts, so the header and the route guard agree from the first click. */
export default defineNuxtPlugin((nuxt) => {
  const auth = useAuth()
  const api = useApi()
  const { locale } = nuxt.$i18n
  // Sign-outs the API never heard of, so the device doesn't stay listed as signed in.
  const settle = () => { void api.settleSignOuts() }
  settle()
  window.addEventListener('online', settle)
  // Once signed in, and whenever the language is switched, save the language in use to the account.
  void auth.restore().then(() => {
    watch(() => [unref(locale), auth.state.value.user?.id], () => { void auth.syncLocale() }, { immediate: true })
  })
})
