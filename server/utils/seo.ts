export const seoLocales = ['en', 'fr', 'de', 'es'] as const

/** The public origin for absolute URLs (canonical, sitemap). NUXT_PUBLIC_I18N_BASE_URL overrides it per environment. */
export const siteOrigin = () => {
  const base = (useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl
  return (base || 'https://app.lykpass.com').replace(/\/$/, '')
}

interface SitemapEvent { slug: string; status: string; starts_at: string; image_url: string | null; organizer: { id: string } }
interface Page { data: SitemapEvent[]; meta: { pagination?: { next_cursor: string | null } | null } }

/** Events that may appear in search: every event the API lists that isn't cancelled (up to 1,000). */
export const indexableEvents = async (): Promise<SitemapEvent[]> => {
  const base = String(useRuntimeConfig().public.apiBase).replace(/\/$/, '')
  const out: SitemapEvent[] = []
  let cursor: string | null = null
  for (let i = 0; i < 10; i++) {
    const page: Page = await $fetch<Page>(`${base}/events`, { query: { limit: 100, ...(cursor ? { cursor } : {}) } })
    out.push(...page.data)
    cursor = page.meta.pagination?.next_cursor ?? null
    if (!cursor) break
  }
  return out.filter((e) => e.status !== 'CANCELLED')
}

interface SitemapLegal { key: string; current: { effective_at: string } | null }

/** Legal documents with a version in force (the hub and each document are listed; earlier versions are noindex). */
export const legalDocuments = async (): Promise<SitemapLegal[]> => {
  const base = String(useRuntimeConfig().public.apiBase).replace(/\/$/, '')
  const res = await $fetch<{ data: SitemapLegal[] }>(`${base}/legal`)
  return res.data.filter((d) => d.current)
}
