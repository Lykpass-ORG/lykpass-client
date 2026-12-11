// One <url> per page and language, each listing every language version (hreflang) plus x-default.
export default defineEventHandler(async (event) => {
  const origin = siteOrigin()
  // The API being down must not break the sitemap: list the fixed pages and let crawlers come back.
  const [listed, legal] = await Promise.all([indexableEvents().catch(() => []), legalDocuments().catch((e) => { console.error('sitemap: legal documents', e); return [] })])
  // An organizer's public page is listed once they have an event that is.
  const organizers = [...new Set(listed.map((e) => e.organizer.id))]
  const legalUpdated = legal.map((d) => d.current!.effective_at.slice(0, 10)).sort().at(-1)
  const pages: { path: string; lastmod?: string; priority: string; changefreq: string; image?: string }[] = [
    { path: '', priority: '1.0', changefreq: 'daily' },
    { path: '/events', priority: '0.9', changefreq: 'hourly' },
    { path: '/legal', lastmod: legalUpdated, priority: '0.4', changefreq: 'monthly' },
    ...legal.map((d) => ({ path: `/legal/${d.key}`, lastmod: d.current!.effective_at.slice(0, 10), priority: '0.4', changefreq: 'monthly' })),
    ...listed.map((e) => ({ path: `/events/${e.slug}`, lastmod: e.starts_at.slice(0, 10), priority: '0.8', changefreq: 'daily', image: e.image_url ?? undefined })),
    ...organizers.map((id) => ({ path: `/organizers/${id}`, priority: '0.5', changefreq: 'weekly' })),
  ]
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const urls = pages.flatMap((p) => seoLocales.map((l) => {
    const alternates = seoLocales.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${esc(`${origin}/${a}${p.path}`)}"/>`).join('\n')
    return [
      '  <url>',
      `    <loc>${esc(`${origin}/${l}${p.path}`)}</loc>`,
      alternates,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(`${origin}/en${p.path}`)}"/>`,
      p.lastmod ? `    <lastmod>${p.lastmod}</lastmod>` : '',
      `    <changefreq>${p.changefreq}</changefreq>`,
      `    <priority>${p.priority}</priority>`,
      p.image ? `    <image:image><image:loc>${esc(p.image.startsWith('https://') ? p.image : origin + p.image)}</image:loc></image:image>` : '',
      '  </url>',
    ].filter(Boolean).join('\n')
  }))
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600, s-maxage=3600')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>
`
})
