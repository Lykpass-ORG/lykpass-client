import type { Ref } from 'vue'
import { plainTitle, type ApiLegalDocument, type ApiLegalSummary } from '~/utils/legal'
import { ApiError } from '~/utils/api'

/*
 * Legal documents come from the API, which serves them from its cache and lets browsers keep them for
 * five minutes. They are fetched during server rendering, so the page (and search engines) get the
 * whole text in the first response, in the language of the URL.
 */

/** Every published document, for the legal hub. */
export function useLegalDocuments() {
  const api = useApi()
  const { locale } = useI18n()
  return useAsyncData(
    () => `legal-hub-${locale.value}`,
    async () => (await api.get<ApiLegalSummary[]>(`/legal?lang=${locale.value}`)).data,
    { dedupe: 'defer' },
  )
}

/** One version of a document (the one in force when `version` is empty). `null` when there is no such document or version. */
export function useLegalDocument(key: () => string, version: () => string | undefined) {
  const api = useApi()
  const { locale } = useI18n()
  return useAsyncData(
    () => `legal-${key()}-${version() ?? 'current'}-${locale.value}`,
    async () => {
      const v = version()
      const path = `/legal/${encodeURIComponent(key())}${v ? `/versions/${encodeURIComponent(v)}` : ''}?lang=${locale.value}`
      try { return (await api.get<ApiLegalDocument>(path)).data }
      catch (e) { if (e instanceof ApiError && (e.status === 404 || e.status === 422)) return null; throw e }
    },
    { dedupe: 'defer' },
  )
}

/**
 * Search and social tags for a document page. The version in force is the canonical, indexed page;
 * earlier and announced versions stay reachable for readers and crawlers but are `noindex, follow`,
 * so search results always lead to the wording that applies. A missing document answers 404.
 */
export function useLegalPageSeo(doc: Ref<ApiLegalDocument | null | undefined>, failed: Ref<boolean>) {
  const { t } = useI18n()
  const localePath = useLocalePath()
  const abs = useAbsoluteUrl()
  if (import.meta.server) {
    const event = useRequestEvent()
    // 404 drops the URL from search; 503 tells crawlers to come back when the API is reachable again.
    if (event && failed.value) setResponseStatus(event, 503)
    else if (event && !doc.value) setResponseStatus(event, 404)
  }
  usePageSeo(() => {
    const d = doc.value
    if (!d) return { title: `${t('legal.notFound.title')} · Lykpass`, description: t('legal.notFound.body') }
    const title = plainTitle(d.title)
    const inForce = d.version === d.current_version
    const url = abs(localePath(inForce ? `/legal/${d.key}` : `/legal/${d.key}/versions/${d.version}`))
    const hub = abs(localePath('/legal'))
    const first = d.history[d.history.length - 1]
    return {
      title: inForce ? `${title} · Lykpass` : `${title} · ${t('legal.doc.version', { version: d.version })} · Lykpass`,
      description: d.summary,
      type: 'article',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          '@id': url,
          url,
          name: title,
          headline: title,
          description: d.summary,
          inLanguage: d.locale,
          version: d.version,
          datePublished: first?.effective_at ?? d.effective_at,
          dateModified: d.effective_at,
          isPartOf: { '@type': 'WebSite', name: 'Lykpass', url: abs(localePath('/')) },
          publisher: { '@type': 'Organization', name: 'Lykpass', url: 'https://lykpass.com', logo: abs('/brand/lykpass-icon-512.png') },
          hasPart: d.sections.map((s) => ({ '@type': 'WebPageElement', '@id': `${url}#${s.id}`, name: s.title })),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Lykpass', item: abs(localePath('/')) },
            { '@type': 'ListItem', position: 2, name: t('legal.hub.title'), item: hub },
            { '@type': 'ListItem', position: 3, name: title, item: url },
          ],
        },
      ],
    }
  })
  useHead(() => {
    const d = doc.value
    if (d && d.version === d.current_version) return {}
    return { meta: [{ key: 'robots', name: 'robots', content: 'noindex, follow' }] }
  })
}
