/** Connection state: offline until reconnected, then a brief "back online". */
export function useOnline() {
  const online = ref(true)
  const recovered = ref(false)
  let t: ReturnType<typeof setTimeout> | undefined
  const set = () => {
    const was = online.value
    online.value = navigator.onLine
    if (!was && online.value) { recovered.value = true; clearTimeout(t); t = setTimeout(() => (recovered.value = false), 3500) }
    if (!online.value) recovered.value = false
  }
  onMounted(() => { online.value = navigator.onLine; window.addEventListener('online', set); window.addEventListener('offline', set) })
  onBeforeUnmount(() => { window.removeEventListener('online', set); window.removeEventListener('offline', set); clearTimeout(t) })
  return { online, recovered }
}
