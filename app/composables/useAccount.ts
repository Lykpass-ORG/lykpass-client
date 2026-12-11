export type AccountScope = 'org' | 'attendee'
/** Which emails someone wants, kept on this device. Who they are, their password and their devices live in the API (useAuth). */
export interface Account { notif: Record<string, boolean> }
const defaults: Record<AccountScope, () => Account> = {
  org: () => ({ notif: { sales: true, refunds: true, lowStock: true, stream: true, marketing: false } }),
  attendee: () => ({ notif: { tickets: true, reminders: true, live: true, news: false } }),
}
export const useAccount = (scope: AccountScope) => useState<Account>(`acct-${scope}`, defaults[scope])
