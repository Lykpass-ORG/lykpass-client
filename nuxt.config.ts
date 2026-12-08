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

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@nuxt/fonts', '@nuxtjs/color-mode'],
  css: ['~/assets/css/main.css'],
  // Pages that read per-device prototype state (orders, consent, organizer data) render in the browser only.
  routeRules: {
    '/tickets': { ssr: false }, '/checkout': { ssr: false }, '/support': { ssr: false }, '/privacy': { ssr: false }, '/organizer/**': { ssr: false },
  },
  vite: { plugins: [tailwindcss(), cssDevSourcemapCompat()] },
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
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '512x512', href: '/brand/lykpass-icon-512.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
})
