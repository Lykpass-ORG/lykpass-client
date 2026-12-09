import type { ApiPayoutLink, ApiPayoutSetup } from '~/utils/api'

/**
 * Where the organizer's money goes. The account lives at the payment provider: bank and identity
 * details are entered on the provider's own pages and never pass through this app.
 * The setup is shared state, so the account card and the per-event rows always agree.
 */
export function usePayouts() {
  const api = useApi()
  const setup = useState<ApiPayoutSetup | null>('payout-setup', () => null)
  const base = '/organizers/me/payouts'
  return {
    setup,
    /** True once the provider has verified the account and money can be sent to it. */
    ready: computed(() => !!setup.value?.can_receive_payouts),
    load: async () => { setup.value = (await api.get<ApiPayoutSetup>(base, true)).data },
    /** Ask the provider for the account's state now, e.g. when the organizer lands back from its pages. */
    refresh: async () => { setup.value = (await api.post<ApiPayoutSetup>(`${base}/refresh`, undefined, true)).data },
    /** A single-use link to the provider's pages. Pass the terms version only when the organizer just agreed to it. */
    link: async (acceptedTermsVersion?: string) =>
      (await api.post<ApiPayoutLink>(`${base}/onboarding-link`, acceptedTermsVersion ? { accepted_terms_version: acceptedTermsVersion } : {}, true)).data,
    clear: () => { setup.value = null },
  }
}
