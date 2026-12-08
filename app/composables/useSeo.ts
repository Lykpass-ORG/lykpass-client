/**
 * SEO for public pages. The language parts (html lang, canonical, hreflang alternates with x-default,
 * og:url, og:locale and og:locale:alternate) come from useLocaleHead in app.vue; this adds the page's
 * title, description, social cards and optional JSON-LD, all in the active language.
 */
export interface PageSeo {
  title: string
  description: string
  /** Site-relative or absolute image, ideally 1200x630. Defaults to the Lykpass social card. */
  image?: string
  imageAlt?: string
  type?: 'website' | 'article'
  /** schema.org objects, emitted as one JSON-LD script. */
  jsonLd?: Record<string, unknown> | Record<string, unknown>[]
}

/** Absolute URL on this site (uses the i18n baseUrl, overridable with NUXT_PUBLIC_I18N_BASE_URL). */
export const useAbsoluteUrl = () => {
  const base = ((useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl || 'https://app.lykpass.com').replace(/\/$/, '')
  return (path: string) => (/^https?:\/\//.test(path) ? path : `${base}${path.startsWith('/') ? '' : '/'}${path}`)
}

// JSON-LD is inlined in a <script>; escape "<" so organizer-written text can never close the tag.
const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')

export function usePageSeo(input: () => PageSeo) {
  const abs = useAbsoluteUrl()
  // Head tags are resolved outside the component during SSR, so pass the request's language to the
  // formatters explicitly (fmtDate, fmtNaira). Use the page's own t() for text inside input.
  const { locale } = useI18n()
  const seo = computed(() => withLocale(locale.value, input))
  useSeoMeta({
    title: () => seo.value.title,
    description: () => seo.value.description,
    ogTitle: () => seo.value.title,
    ogDescription: () => seo.value.description,
    ogType: () => seo.value.type ?? 'website',
    ogSiteName: 'Lykpass',
    ogImage: () => abs(seo.value.image ?? '/og/default.jpg'),
    ogImageAlt: () => seo.value.imageAlt ?? seo.value.title,
    ogImageWidth: () => (seo.value.image ? undefined : 1200),
    ogImageHeight: () => (seo.value.image ? undefined : 630),
    twitterCard: 'summary_large_image',
    twitterTitle: () => seo.value.title,
    twitterDescription: () => seo.value.description,
    twitterImage: () => abs(seo.value.image ?? '/og/default.jpg'),
    twitterImageAlt: () => seo.value.imageAlt ?? seo.value.title,
  })
  useHead(() => (seo.value.jsonLd ? { script: [{ key: 'ld-json', type: 'application/ld+json', innerHTML: ldJson(seo.value.jsonLd) }] } : {}))
}
