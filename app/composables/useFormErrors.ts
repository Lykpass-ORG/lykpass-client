import { ApiError, NETWORK_ERROR } from '~/utils/api'

/**
 * Turns a failed API call into what a form shows: a message under each rejected field, or one message for
 * the whole form. API messages arrive already translated; only "can't reach the server" is ours.
 */
export function useFormErrors() {
  const { t } = useI18n()
  const fields = ref<Record<string, string>>({})
  const form = ref('')
  const reset = () => { fields.value = {}; form.value = '' }
  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.code !== NETWORK_ERROR && e.message) {
      fields.value = e.fields
      form.value = Object.keys(e.fields).length ? '' : e.message
    } else {
      form.value = e instanceof ApiError && e.code === NETWORK_ERROR ? t('auth.err.network') : t('auth.err.generic')
    }
  }
  return { fields, form, reset, fail }
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
/** Mirrors the API's rule: at least 8 characters, and not only letters or only digits. */
export const passwordProblem = (v: string): 'short' | 'weak' | '' => (v.length < 8 ? 'short' : /^\d+$/.test(v) || /^\p{L}+$/u.test(v) ? 'weak' : '')
