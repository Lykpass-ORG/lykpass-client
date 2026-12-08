import { events } from '~/data/events'

export const seoLocales = ['en', 'fr', 'de', 'es'] as const

/** The public origin for absolute URLs (canonical, sitemap). NUXT_PUBLIC_I18N_BASE_URL overrides it per environment. */
export const siteOrigin = () => {
  const base = (useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl
  return (base || 'https://app.lykpass.com').replace(/\/$/, '')
}

/** Events that may appear in search: listed (moderation clear) and not cancelled. */
export const indexableEvents = () => events.filter((e) => (!e.moderation || e.moderation.state === 'clear') && e.status !== 'cancelled')
