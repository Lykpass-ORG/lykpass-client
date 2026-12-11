import type {
  ApiCampaign, ApiEmailPreferences, ApiEmailPreview, ApiEmailSubscription, ApiMarketingAudience, ApiMarketingConsent, ApiMarketingDraft,
  ApiMarketingOverview, ApiMarketingSender, ApiMarketingSending, ApiSubscriber, CampaignInput, MarketingContentInput, SubscriberStatus, UnsubscribeReason,
} from '~/utils/api'

/**
 * Organizers' marketing emails, against the API (lykpass-api `app/modules/marketing`): asking for them,
 * leaving them, and sending them. Who may be emailed and how many go out a day is the API's to decide.
 */
export function useMarketingApi() {
  const api = useApi()
  const page = async <T>(path: string) => {
    const r = await api.get<T[]>(path, true)
    return { items: r.data, next: r.meta.pagination?.next_cursor ?? null }
  }
  const cursorOf = (cursor: string | null) => (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '')
  const mine = '/organizers/me/marketing'
  return {
    /* Asking for an organizer's emails */
    consent: async (organizerId: string) => (await api.get<ApiMarketingConsent>(`/marketing/consent?organizer_id=${organizerId}`, 'optional')).data,
    /** Signed in: subscribed at once. Signed out: an email asks them to confirm. Returns the API's own message. */
    subscribe: async (body: { organizer_id: string; accept: boolean; email?: string; name?: string }) => {
      const r = await api.post<{ status: SubscriberStatus }>('/marketing/subscriptions', body, 'optional')
      return { status: r.data.status, message: r.message }
    },
    confirm: async (token: string) => (await api.post<ApiEmailPreferences>('/marketing/confirm', { token })).data,

    /* Links in the emails: no sign-in needed */
    preferences: async (token: string) => (await api.post<ApiEmailPreferences>('/marketing/preferences', { token })).data,
    unsubscribe: async (token: string, scope: 'ORGANIZER' | 'ALL') => (await api.post<ApiEmailPreferences>('/marketing/unsubscribe', { token, scope })).data,
    undo: async (token: string) => (await api.post<ApiEmailPreferences>('/marketing/unsubscribe/undo', { token })).data,
    reason: async (token: string, reason: UnsubscribeReason) => (await api.post<ApiEmailPreferences>('/marketing/unsubscribe/reason', { token, reason })).data,

    /* The signed-in person's own */
    subscriptions: async () => (await api.get<ApiEmailSubscription[]>('/marketing/me', true)).data,
    optIn: async (organizerId: string) => (await api.put<ApiEmailSubscription[]>(`/marketing/me/${organizerId}`, undefined)).data,
    /** Without an organizer: all of them. */
    optOut: async (organizerId?: string) => (await api.post<ApiEmailSubscription[]>('/marketing/me/opt-out', organizerId ? { organizer_id: organizerId } : {}, true)).data,

    /* The organizer */
    overview: async () => (await api.get<ApiMarketingOverview>(mine, true)).data,
    saveSender: async (body: { reply_to: string; postal_address: string }) => (await api.put<ApiMarketingSender>(`${mine}/sender`, body)).data,
    subscribers: (status: SubscriberStatus, q: string, cursor: string | null, limit: number) =>
      page<ApiSubscriber>(`${mine}/subscribers?status=${status}&limit=${limit}${q ? `&q=${encodeURIComponent(q)}` : ''}${cursorOf(cursor)}`),
    removeSubscriber: async (id: string) => (await api.post<ApiSubscriber>(`${mine}/subscribers/${id}/opt-out`, undefined, true)).message,
    audiences: async (eventId: string) => (await api.get<ApiMarketingAudience[]>(`${mine}/audiences?event_id=${eventId}`, true)).data,
    drafts: async (eventId: string, locale: string) => (await api.get<ApiMarketingDraft[]>(`${mine}/drafts?event_id=${eventId}&locale=${locale}`, true)).data,
    preview: async (body: MarketingContentInput) => (await api.post<ApiEmailPreview>(`${mine}/preview`, body, true)).data,
    /** Sent to the signed-in person only. Returns the API's message, which names the address. */
    test: async (body: MarketingContentInput) => (await api.post<null>(`${mine}/test`, body, true)).message,
    approve: async (body: CampaignInput) => { const r = await api.post<ApiCampaign>(`${mine}/campaigns`, body, true); return { campaign: r.data, message: r.message } },
    campaigns: (cursor: string | null, limit: number) => page<ApiCampaign>(`${mine}/campaigns?limit=${limit}${cursorOf(cursor)}`),
    stop: async (id: string) => (await api.post<ApiCampaign>(`${mine}/campaigns/${id}/stop`, undefined, true)).data,
  }
}

/** The API's limits, checked here too so a mistake shows while typing. */
export const MAIL_SUBJECT = { min: 3, max: 120 } as const
export const MAIL_BODY = { min: 20, max: 2000 } as const
export const hasLink = (s: string) => /https?:\/\/|www\.|\b[\w-]+\.(?:com|net|org|io|me|ly|co|link|xyz|info|biz)\//i.test(s)

/**
 * When `count` more emails would be through, given what today still allows and what already waits.
 * `days` 1 is today; `last` is the day the last one goes out. No daily limit: all of it today.
 */
export const sendPlan = (count: number, s: ApiMarketingSending): { days: number; last: Date } => {
  const total = s.waiting + count
  if (s.left_today === null || !s.per_day || total <= s.left_today) return { days: 1, last: new Date() }
  const more = Math.ceil((total - s.left_today) / s.per_day)
  return { days: 1 + more, last: new Date(new Date(s.resets_at).getTime() + (more - 1) * 86_400_000) }
}
