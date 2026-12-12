import type { ApiBank, ApiDispute, ApiPayout, ApiPayoutDetail, ApiPayoutLink, ApiPayoutSetup, ApiPayoutsOverview, PayoutMethod } from '~/utils/api'

/**
 * Where the organizer's money goes: one payout account per country it sells in, each at that country's
 * payment provider (Stripe, Xendit, Paystack). Revenue from a country is paid out through its account.
 * Identity and bank details are entered on the provider's own pages; where a provider has none (Paystack),
 * the bank account number is relayed to it and never stored. The list is shared state, so the account
 * card and the per-event rows always agree.
 */
export function usePayouts() {
  const api = useApi()
  const setups = useState<ApiPayoutSetup[] | null>('payout-setups', () => null)
  const base = '/organizers/me/payouts'
  const q = (country: string) => `?country=${encodeURIComponent(country)}`
  /** Put a freshly read setup in the list (in place, or after the others when it is a new country). */
  const keep = (s: ApiPayoutSetup) => {
    const list = setups.value ?? []
    const at = list.findIndex((x) => x.country === s.country)
    setups.value = at < 0 ? [...list, s] : list.map((x, i) => (i === at ? s : x))
    return s
  }
  return {
    setups,
    /** The organizer's own country. */
    home: computed(() => setups.value?.find((s) => s.home) ?? null),
    /** True once the home country's account is verified and money can be sent to it. */
    ready: computed(() => !!setups.value?.find((s) => s.home)?.can_receive_payouts),
    load: async () => { setups.value = (await api.get<ApiPayoutSetup[]>(`${base}/accounts`, true)).data },
    /** One country's setup, e.g. one the organizer is about to add. Not kept until an account is opened. */
    get: async (country: string) => (await api.get<ApiPayoutSetup>(base + q(country), true)).data,
    /** Ask the provider for the account's state now, e.g. when the organizer lands back from its pages. */
    refresh: async (country: string) => keep((await api.post<ApiPayoutSetup>(`${base}/refresh${q(country)}`, undefined, true)).data),
    /**
     * A single-use link to the provider's pages. Pass the terms version only when the organizer just agreed
     * to it, and `confirms` when they just stated they are established in that (non-home) country.
     */
    link: async (country: string, acceptedTermsVersion?: string, confirms = false) =>
      (await api.post<ApiPayoutLink>(`${base}/onboarding-link`, {
        country, ...(acceptedTermsVersion ? { accepted_terms_version: acceptedTermsVersion } : {}), ...(confirms ? { confirms_establishment: true } : {}),
      }, true)).data,
    /** The banks of a country where the account number is typed here, or its mobile money networks. */
    /** With `find`, only those meant by these words, best match first. */
    banks: async (country: string, method: PayoutMethod = 'BANK', find = '') =>
      (await api.get<ApiBank[]>(`${base}/banks${q(country)}&method=${method}${find ? `&q=${encodeURIComponent(find)}` : ''}`, true)).data,
    /**
     * Whose account it is, before saving: the bank's name for it, only ever when it is the organizer's own
     * (PAYOUT_BANK_ACCOUNT_NAME_MISMATCH otherwise, without the name). Nothing is stored.
     */
    checkBankAccount: async (country: string, body: { method: PayoutMethod; bank_code: string; account_number: string }) =>
      (await api.post<{ account_name: string }>(`${base}/bank-account/check`, { country, ...body }, true)).data,
    /** Register (or change) the bank account (or mobile money wallet) paid in `country`. The bank checks it is in the organizer's name. */
    setBankAccount: async (country: string, body: { method: PayoutMethod; bank_code: string; account_number: string; accepted_terms_version?: string; confirms_establishment?: boolean }) =>
      keep((await api.put<ApiPayoutSetup>(`${base}/bank-account`, { country, ...body }, true)).data),
    clear: () => { setups.value = null },
    /** What the organizer is owed per country: payable now, coming from events, on its way, paid out. Owners only. */
    overview: async () => (await api.get<ApiPayoutsOverview>(`${base}/balance`, true)).data,
    /** Past payouts, newest first, a page at a time. */
    history: async (cursor?: string | null) => {
      const res = await api.get<ApiPayout[]>(`${base}/history?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, true)
      return { items: res.data, next: res.meta.pagination?.has_more ? res.meta.pagination.next_cursor : null }
    },
    /** Payments the buyers disputed with their bank, newest first, a page at a time. */
    disputes: async (cursor?: string | null) => {
      const res = await api.get<ApiDispute[]>(`${base}/disputes?limit=10${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, true)
      return { items: res.data, next: res.meta.pagination?.has_more ? res.meta.pagination.next_cursor : null }
    },
    /** One payout, with what it paid for per event. */
    payout: async (id: string) => (await api.get<ApiPayoutDetail>(`${base}/history/${encodeURIComponent(id)}`, true)).data,
  }
}
