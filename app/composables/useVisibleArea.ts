/**
 * The part of the screen a person can see while `active`: phones lay their keyboard over the page without making it
 * smaller, so something pinned to the bottom of a full-screen sheet ends up behind it. Give the sheet this style.
 */
export function useVisibleArea(active: Ref<boolean>) {
  const style = ref<Record<string, string>>({})
  /** The keyboard is up. */
  const keyboard = ref(false)
  const look = () => {
    const v = window.visualViewport
    if (!v || v.scale > 1.01) return // zoomed in by the reader: leave the sheet where it is
    style.value = { top: `${v.offsetTop}px`, height: `${v.height}px` }
    keyboard.value = document.documentElement.clientHeight - v.height > 120
  }
  const stop = () => {
    window.visualViewport?.removeEventListener('resize', look)
    window.visualViewport?.removeEventListener('scroll', look)
  }
  watch(active, (v) => {
    if (!import.meta.client) return
    stop()
    if (!v) { keyboard.value = false; return }
    look()
    window.visualViewport?.addEventListener('resize', look)
    window.visualViewport?.addEventListener('scroll', look)
  }, { immediate: true })
  onBeforeUnmount(() => { if (import.meta.client) stop() })
  return { style, keyboard }
}
