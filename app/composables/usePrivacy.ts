export interface PrivacyState { personalization: boolean; reminders: boolean; interests: string[]; chatRetention: boolean; reminderCap?: number }
export const usePrivacy = () => useState<PrivacyState>('privacy', () => ({ personalization: false, reminders: false, interests: [], chatRetention: true, reminderCap: 2 }))
