// Production: crawl public pages, skip personal and organizer pages. Staging/previews (NUXT_PUBLIC_INDEXABLE=false): crawl nothing.
export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  if (!useRuntimeConfig().public.indexable) return 'User-agent: *\nDisallow: /\n'
  const priv = ['/tickets', '/checkout', '/support', '/privacy', '/saved', '/notifications', '/account', '/organizer', '/email']
  // Rules match by prefix, and "/organizer" would also hide the public "/organizers/<id>" pages: the longer Allow wins.
  const open = ['/organizers/']
  const lines = ['User-agent: *', 'Allow: /', ...seoLocales.flatMap((l) => open.map((p) => `Allow: /${l}${p}`)), ...seoLocales.flatMap((l) => priv.map((p) => `Disallow: /${l}${p}`)), ...priv.map((p) => `Disallow: ${p}`), '', `Sitemap: ${siteOrigin()}/sitemap.xml`, '']
  return lines.join('\n')
})
