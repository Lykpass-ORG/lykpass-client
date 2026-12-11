import type { ApiVerification, ApiVerificationLink } from '~/utils/api'

/**
 * The identity check that comes before payouts, run by Didit on its own pages: an individual organizer's
 * owner shows an ID and a selfie and confirms their phone (KYC); a registered business is checked against its
 * registry and key people (KYB). Payout setup stays closed until `verified`. Shared state, so the check card
 * and the payout accounts below it always agree.
 */
export function useVerification() {
  const api = useApi()
  const check = useState<ApiVerification | null>('identity-check', () => null)
  const base = '/organizers/me/verification'
  const keep = (v: ApiVerification) => { check.value = v; return v }
  return {
    check,
    /** True once the check is approved and payout accounts can be set up. */
    verified: computed(() => !!check.value?.verified),
    load: async () => keep((await api.get<ApiVerification>(base, true)).data),
    /** Read the result from Didit now, e.g. when they land back from its pages. */
    refresh: async () => keep((await api.post<ApiVerification>(`${base}/refresh`, undefined, true)).data),
    /** Didit's page. Pass the consent version only when they just ticked the box (a new check needs it). */
    start: async (acceptedConsentVersion?: string) =>
      (await api.post<ApiVerificationLink>(`${base}/start`, acceptedConsentVersion ? { accepted_consent_version: acceptedConsentVersion } : {}, true)).data,
    /** A co-owner asks the account owner to verify (once every 12 hours). Returns the API's message. */
    remind: async () => (await api.post<null>(`${base}/remind`, undefined, true)).message,
    clear: () => { check.value = null },
  }
}
