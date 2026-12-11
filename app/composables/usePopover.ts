/**
 * Shared popover behaviour for the Apple-style pickers: fixed placement under the trigger (flipping above when
 * short of room), a bottom sheet on phones, closing on outside click or Escape, and focus returning to the trigger.
 */
export function usePopover(opts: { minWidth?: number; matchTrigger?: boolean; estHeight?: number; maxHeight?: number } = {}) {
  const open = ref(false)
  const trigger = ref<HTMLElement | null>(null)
  const panel = ref<HTMLElement | null>(null)
  const sheet = ref(false)
  const style = ref<Record<string, string>>({})

  const place = () => {
    const t = trigger.value
    if (!t) return
    const r = t.getBoundingClientRect()
    const vw = document.documentElement.clientWidth // without the scrollbar, so a panel never slides under it
    const vh = window.innerHeight
    sheet.value = window.innerWidth < 640
    if (sheet.value) { style.value = {}; return }
    const width = opts.matchTrigger ? Math.max(r.width, opts.minWidth ?? 0) : (opts.minWidth ?? r.width)
    const est = opts.estHeight ?? 320
    const below = vh - r.bottom - 12
    const above = r.top - 12
    const up = below < est && above > below
    const left = Math.min(Math.max(8, r.left), Math.max(8, vw - width - 8))
    style.value = { position: 'fixed', left: `${left}px`, width: `${width}px`, maxHeight: `${Math.min(up ? above : below, opts.maxHeight ?? 420)}px`, ...(up ? { bottom: `${vh - r.top + 8}px` } : { top: `${r.bottom + 8}px` }) }
  }
  const close = (refocus = false) => { open.value = false; if (refocus) nextTick(() => trigger.value?.focus()) }
  const toggle = () => { if (open.value) return close(); place(); open.value = true }

  const onDown = (e: MouseEvent | TouchEvent) => {
    const el = e.target as Node
    if (!open.value || trigger.value?.contains(el) || panel.value?.contains(el)) return
    close()
  }
  const onKey = (e: KeyboardEvent) => { if (open.value && e.key === 'Escape') { e.stopPropagation(); close(true) } }
  const onMove = () => { if (open.value) place() }
  // As a bottom sheet (phones) the page behind must not scroll under a finger. The earlier value is put
  // back on closing, so a dialog that already holds the page still stays held.
  let held: string | null = null
  const release = () => { if (held !== null) { document.documentElement.style.overflow = held; held = null } }
  watch(open, (v) => {
    if (!import.meta.client) return
    if (v && sheet.value && held === null) { held = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden' }
    else if (!v) release()
  })
  onMounted(() => {
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, { passive: true, capture: true })
  })
  onBeforeUnmount(() => {
    release()
    document.removeEventListener('mousedown', onDown)
    document.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', onMove)
    window.removeEventListener('scroll', onMove, { capture: true } as EventListenerOptions)
  })
  return { open, trigger, panel, sheet, style, toggle, close, place }
}
