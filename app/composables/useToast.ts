export interface ToastItem { id: number; text: string; tone: 'ok' | 'warn' | 'bad'; action?: { label: string; run: () => void } }
let n = 0
export const useToasts = () => useState<ToastItem[]>('toasts', () => [])
/** Short messages with an optional Undo, for reversible actions such as removing a guest. */
export function useToast() {
  const list = useToasts()
  const dismiss = (id: number) => { list.value = list.value.filter((t) => t.id !== id) }
  const push = (text: string, opts: { tone?: ToastItem['tone']; action?: ToastItem['action']; ms?: number } = {}) => {
    const id = ++n
    list.value = [...list.value.slice(-2), { id, text, tone: opts.tone ?? 'ok', action: opts.action }]
    setTimeout(() => dismiss(id), opts.ms ?? (opts.action ? 8000 : 4500))
    return id
  }
  return { push, dismiss }
}
