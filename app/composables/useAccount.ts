export type AccountScope = 'org' | 'attendee'
export interface Session { id: string; device: string; place: string; last: string; current?: boolean }
export interface Account {
  name: string; email: string; emailPending?: string; phone: string; dob: string
  passwordChangedAt: number | null
  twoFa: { enabled: boolean; enabledAt?: number }
  recovery: string[]
  sessions: Session[]
  notif: Record<string, boolean>
}
const sessions = (): Session[] => [
  { id: 's1', device: 'This browser', place: 'Lagos, Nigeria', last: 'Active now', current: true },
  { id: 's2', device: 'Safari on iPhone', place: 'Abuja, Nigeria', last: 'Yesterday' },
  { id: 's3', device: 'Chrome on Windows', place: 'Port Harcourt, Nigeria', last: '3 days ago' },
]
const defaults: Record<AccountScope, () => Account> = {
  org: () => ({ name: 'Blue Hour owner', email: 'owner@blue-hour.example', phone: '', dob: '', passwordChangedAt: null, twoFa: { enabled: false }, recovery: [], sessions: sessions(), notif: { sales: true, refunds: true, lowStock: true, stream: true, marketing: false } }),
  attendee: () => ({ name: '', email: '', phone: '', dob: '', passwordChangedAt: null, twoFa: { enabled: false }, recovery: [], sessions: sessions(), notif: { tickets: true, reminders: true, live: true, news: false } }),
}
export const useAccount = (scope: AccountScope) => useState<Account>(`acct-${scope}`, defaults[scope])

/* Sensitive actions ask for a fresh two-factor code first. */
const stepState = () => useState<{ open: boolean; reason: string; scope: AccountScope }>('stepup', () => ({ open: false, reason: '', scope: 'org' }))
let resolver: ((ok: boolean) => void) | null = null
export function useStepUp(scope: AccountScope = 'org') {
  const st = stepState()
  const ask = (reason: string) => new Promise<boolean>((res) => { resolver = res; st.value = { open: true, reason, scope } })
  const done = (ok: boolean) => { st.value.open = false; resolver?.(ok); resolver = null }
  return { ask, done, st }
}
export const isValidCode = (c: string) => /^\d{6}$/.test(c) && c !== '000000'
