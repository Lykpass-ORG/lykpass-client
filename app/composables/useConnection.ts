/**
 * Whether this device can reach the internet, for the offline screen.
 *
 * `navigator.onLine` only says a network is attached (a café Wi-Fi with no internet still reads as
 * online), so "offline" is confirmed by fetching a tiny file of our own, never from cache. While
 * offline it checks again by itself, waiting longer each time (3 s, 5 s, 10 s, 20 s, then every 30 s),
 * and at once when the browser says a network is back. `nextIn` counts down to the next check.
 */
const WAITS = [3, 5, 10, 20, 30]

export function useConnection() {
  const offline = ref(false)
  const checking = ref(false)
  const nextIn = ref(0)
  let attempt = 0
  let again = false
  let timer: ReturnType<typeof setInterval> | undefined
  let settle: ReturnType<typeof setTimeout> | undefined

  const reachable = async () => {
    if (!navigator.onLine) return false
    const ctl = new AbortController()
    const limit = setTimeout(() => ctl.abort(), 5000)
    try {
      const r = await fetch(`/icon.svg?online=${Date.now()}`, { method: 'HEAD', cache: 'no-store', signal: ctl.signal })
      return r.ok
    } catch {
      return false
    } finally {
      clearTimeout(limit)
    }
  }

  const stopClock = () => { clearInterval(timer); timer = undefined; nextIn.value = 0 }
  const schedule = () => {
    stopClock()
    nextIn.value = WAITS[Math.min(attempt, WAITS.length - 1)]!
    attempt++
    timer = setInterval(() => { if (--nextIn.value <= 0) void check() }, 1000)
  }

  /** Look now. Shows "checking" for at least a moment, so a quick answer still reads as an answer. */
  async function check(): Promise<boolean> {
    // Asked again while a check is under way (the network came back mid-check): look once more after it.
    if (checking.value) { again = true; return !offline.value }
    again = false
    stopClock()
    checking.value = true
    const [ok] = await Promise.all([reachable(), new Promise((r) => setTimeout(r, 700))])
    checking.value = false
    if (ok) { offline.value = false; attempt = 0; return true }
    if (again) return check()
    offline.value = true
    schedule()
    return false
  }

  // A dropped network often comes back within a second (switching cells, Wi-Fi roaming): only call it
  // offline once it has stayed down for a moment.
  const onOffline = () => { clearTimeout(settle); settle = setTimeout(() => { if (!navigator.onLine) { offline.value = true; attempt = 0; schedule() } }, 900) }
  const onOnline = () => { clearTimeout(settle); if (offline.value) void check() }

  onMounted(() => {
    addEventListener('offline', onOffline)
    addEventListener('online', onOnline)
    if (!navigator.onLine) { offline.value = true; schedule() }
  })
  onBeforeUnmount(() => {
    removeEventListener('offline', onOffline)
    removeEventListener('online', onOnline)
    stopClock()
    clearTimeout(settle)
  })

  /** Treat the connection as gone now (a page failed to load), and start checking. */
  const markOffline = () => { offline.value = true; attempt = 0; schedule() }

  return { offline: readonly(offline), checking: readonly(checking), nextIn: readonly(nextIn), check, markOffline, reachable }
}
