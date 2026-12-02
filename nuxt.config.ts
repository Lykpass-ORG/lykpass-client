import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@nuxt/fonts', '@nuxtjs/color-mode'],
  css: ['~/assets/css/main.css'],
  // Pages that read per-device prototype state (orders, consent, organizer data) render in the browser only.
  routeRules: {
    '/tickets': { ssr: false }, '/checkout': { ssr: false }, '/support': { ssr: false }, '/privacy': { ssr: false }, '/organizer/**': { ssr: false },
  },
  vite: { plugins: [tailwindcss()] },
  colorMode: { preference: 'system', fallback: 'light', dataValue: 'theme', classSuffix: '', storageKey: 'theme' },
  fonts: {
    families: [
      { name: 'Bricolage Grotesque', provider: 'google', weights: [500, 700, 800] },
      { name: 'Geist', provider: 'google', weights: [400, 500, 600] },
    ],
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Lykpass: find real events with AI',
      meta: [
        { name: 'description', content: 'Tell Lykpass what you feel like doing and get real, bookable events that fit your budget, date and taste.' },
        { name: 'theme-color', content: '#ff5709' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' }],
    },
  },
})
