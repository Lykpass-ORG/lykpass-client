/** Keeps keyboard focus inside a dialog while it is open, and gives it back to what opened it. */
export function useFocusTrap(el: Ref<HTMLElement | null>, active: Ref<boolean>) {
  let prev: HTMLElement | null = null
  const sel = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !el.value) return
    const f = [...el.value.querySelectorAll<HTMLElement>(sel)].filter((x) => x.offsetParent !== null)
    if (!f.length) return
    const first = f[0]!, last = f[f.length - 1]!
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  watch(active, async (v) => {
    if (v) {
      prev = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', onKey)
      await nextTick()
      setTimeout(() => {
        const t = el.value
        // data-autofocus may sit on a wrapper (a field component): focus the control inside it.
        const marked = t?.querySelector<HTMLElement>('[data-autofocus]')
        const wanted = marked && !marked.matches(sel) ? marked.querySelector<HTMLElement>(sel) ?? marked : marked
        ;(wanted ?? t?.querySelector<HTMLElement>(sel) ?? t)?.focus?.()
      }, 60)
    } else {
      document.removeEventListener('keydown', onKey)
      prev?.focus?.(); prev = null
    }
  })
  onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
}
