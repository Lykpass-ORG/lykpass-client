// On staging and previews (NUXT_PUBLIC_INDEXABLE=false) every response is marked noindex, so a staging URL
// that leaks into search results can never outrank or duplicate production.
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('request', (event) => {
    if (!useRuntimeConfig(event).public.indexable) setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  })
})
