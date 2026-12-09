/** Types and the error class for the Lykpass API (see lykpass-api: one envelope for every response). */

export interface ApiFieldError { field: string; code: string; message: string }
export interface ApiEnvelope<T> {
  status: 'success' | 'error'
  code: string
  /** Already in the user's language: the API answers in the language sent with the request. */
  message: string
  data: T
  errors: ApiFieldError[] | null
  meta: { request_id: string | null; locale: string; timestamp: string }
}

export type UserRole = 'CUSTOMER' | 'ORGANIZER' | 'ADMIN'
export interface ApiUser {
  id: string; email: string; full_name: string | null; avatar_url: string | null
  locale: string; roles: UserRole[]; email_verified: boolean; has_password: boolean; created_at: string
}
export interface TokenPair { access_token: string; access_token_expires_at: string; refresh_token: string; refresh_token_expires_at: string }
export interface AuthResult { user: ApiUser; tokens: TokenPair; is_new_user: boolean }
export interface VerificationPending { email: string; code_expires_in: number | null; resend_available_in: number }

export type OrganizerAccountType = 'INDIVIDUAL' | 'CORPORATE'
export interface OrganizerProfileInput {
  account_type: OrganizerAccountType; display_name: string; country: string
  phone?: string | null; legal_name?: string | null; registration_number?: string | null; website?: string | null
}
export interface OrganizerNotifications { sales: boolean; refunds: boolean; low_stock: boolean; stream: boolean; marketing: boolean }
export interface OrganizerProfile extends Required<OrganizerProfileInput> { id: string; notifications: OrganizerNotifications; created_at: string; updated_at: string }
/** A device signed in to the account. */
export interface ApiSession { id: string; auth_method: string; user_agent: string | null; ip_address: string | null; created_at: string; last_used_at: string; expires_at: string; is_current: boolean }

/** A failed API call. Branch on `code`; show `message` (localized by the API) or a field's own message. */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
    public fields: Record<string, string> = {},
    public data: unknown = null,
  ) { super(message) }
}

/** No answer from the API at all (offline, server down, blocked by CORS). */
export const NETWORK_ERROR = 'NETWORK_ERROR'
export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError
