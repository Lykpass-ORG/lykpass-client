import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'

// Nuxt's vite-builder still sets `css.devSourcemap`, which Vite 8 deprecated in favour of
// `dev.sourcemap.css`. Move the value across before Vite validates the config.
// Remove once @nuxt/vite-builder stops setting it.
const cssDevSourcemapCompat = (): Plugin => ({
  name: 'lykpass:css-dev-sourcemap-compat',
  config(config) {
    const value = config.css?.devSourcemap
    if (value === undefined) return
    delete config.css!.devSourcemap
    const dev = (config.dev ??= {})
    const current = dev.sourcemap
    dev.sourcemap = typeof current === 'boolean' ? { js: current, css: value } : { ...current, css: value }
  },
})

// Same language codes and URL scheme as the landing page (lykpass-landing-ui/src/i18n/config.ts).
const localeCodes = ['en', 'fr', 'de', 'es']

// Personal pages: rendered in the browser only (they read per-device prototype state) and never indexed.
const privatePages = ['/tickets', '/checkout', '/orders/**', '/support', '/privacy', '/saved', '/notifications', '/account', '/account/**', '/organizer', '/organizer/**', '/auth/**', '/join', '/admin/**', '/email/**']
const clientOnly = new Set(['/tickets', '/checkout', '/orders/**', '/support', '/privacy', '/saved', '/notifications', '/account/**', '/organizer', '/organizer/**', '/auth/**', '/join', '/admin/**', '/email/**'])
const noindex = { 'X-Robots-Tag': 'noindex, nofollow' }

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@nuxt/fonts', '@nuxtjs/color-mode', '@nuxtjs/i18n'],
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      // Set NUXT_PUBLIC_INDEXABLE=false on staging and previews: robots.txt disallows everything and
      // every response gets X-Robots-Tag: noindex, so only production is ever indexed.
      indexable: true,
      // The Lykpass API (lykpass-api), including its /api/v1 prefix. Set NUXT_PUBLIC_API_BASE per environment.
      apiBase: 'http://localhost:8000/api/v1',
      // Google sign-in: the OAuth web client ID (must also be in the API's GOOGLE_CLIENT_IDS). Empty hides the button.
      googleClientId: '',
      // Venue suggestions in the event forms: a Google Maps website key (Maps JavaScript API + Places API (New),
      // restricted by referrer). Empty leaves the venue box a plain text field. Set NUXT_PUBLIC_GOOGLE_MAPS_KEY.
      googleMapsKey: '',
      // Where people write to us, e.g. to change an organizer's country (only a LykPass admin can).
      supportEmail: 'support@lykpass.com',
    },
  },
  routeRules: Object.fromEntries(
    privatePages.flatMap((p) => [p, ...localeCodes.map((l) => `/${l}${p}`)].map((path) => [path, { headers: noindex, ...(clientOnly.has(p) ? { ssr: false } : {}) }])),
  ),
  i18n: {
    // Same languages as the landing page (lykpass-landing-ui/src/i18n/config.ts).
    locales: [
      { code: 'en', language: 'en-GB', name: 'English', file: 'en.json' },
      { code: 'fr', language: 'fr-FR', name: 'Français', file: 'fr.json' },
      { code: 'de', language: 'de-DE', name: 'Deutsch', file: 'de.json' },
      { code: 'es', language: 'es-ES', name: 'Español', file: 'es.json' },
    ],
    defaultLocale: 'en',
    // Every language is prefixed, like the landing page (/en/events, /de/events), so a link from the
    // landing page always carries the visitor's language and every URL has exactly one language.
    strategy: 'prefix',
    // For hreflang, canonical and og:url. Override per environment with NUXT_PUBLIC_I18N_BASE_URL.
    baseUrl: 'https://app.lykpass.com',
    // A URL without a language (/, /events) redirects to the remembered language, then the browser's.
    // The cookie is the landing page's NEXT_LOCALE: set LOCALE_COOKIE_DOMAIN=.lykpass.com in production
    // so both sites share it and a language picked on either one carries over to the other.
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'NEXT_LOCALE',
      cookieDomain: process.env.LOCALE_COOKIE_DOMAIN || null,
      // Secure on the shared https domain; off for local builds so an http landing page can still update it.
      cookieSecure: !!process.env.LOCALE_COOKIE_DOMAIN,
      redirectOn: 'no prefix',
      alwaysRedirect: false,
      fallbackLocale: 'en',
    },
  },
  vite: { plugins: [tailwindcss(), cssDevSourcemapCompat()] },
  colorMode: { preference: 'system', fallback: 'light', dataValue: 'theme', classSuffix: '', storageKey: 'theme', disableTransition: true },
  fonts: {
    families: [
      { name: 'Barlow Condensed', provider: 'google', weights: [500, 600] },
      { name: 'Geist Mono', provider: 'google', weights: [400, 500, 600] },
      { name: 'Geist', provider: 'google', weights: [400, 500, 600] },
    ],
  },
  app: {
    head: {
      // lang, title, description and hreflang come from the active language (app/app.vue).
      // `cover`: without it iPhones answer 0 for every env(safe-area-inset-*), and bars at the bottom sit under the home indicator.
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '512x512', href: '/brand/lykpass-icon-512.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
})
