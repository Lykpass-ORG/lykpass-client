/**
 * The reader's own time zone, for every time that isn't an event's (a payment deadline, when an order was
 * placed, "today"): fmtDate and fmtTime read it when no zone is named. In the browser it is the device's.
 * The server can't see that, so a page it renders starts from where the request came from (Vercel's
 * header, never stored) and is put right once the page is live.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const zone = useState('viewer-zone', () => {
    if (import.meta.client) return browserTimeZone()
    const said = useRequestHeader('x-vercel-ip-timezone')
    return said && isTimeZone(said) ? said : DEFAULT_TIME_ZONE
  })
  if (import.meta.client) {
    const read = () => { zone.value = browserTimeZone() }
    nuxtApp.hook('app:suspense:resolve', read)
    // Back from a flight with the tab still open: the device has moved on to another zone.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) read() })
  }
  return { provide: { viewerZone: zone } }
})
