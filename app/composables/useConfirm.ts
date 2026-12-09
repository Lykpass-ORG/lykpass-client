import type { Component } from 'vue'

/** What the "are you sure?" dialog says. `tone: 'bad'` is for removing, signing out and other losses. */
export interface ConfirmAsk { title: string; body?: string; confirmLabel: string; cancelLabel?: string; icon?: Component; tone?: 'neutral' | 'bad' }

// One dialog for the whole app (rendered by <UiConfirmHost> in the layouts), so every action asks the same way.
const current = shallowRef<ConfirmAsk | null>(null)
const open = ref(false)
let settle: ((ok: boolean) => void) | null = null

/**
 * Ask before doing something: `if (!(await confirm({ ... }))) return`.
 * Resolves true only when the person presses the confirm button; closing it any other way is a no.
 */
export function useConfirm() {
  const confirm = (ask: ConfirmAsk) => new Promise<boolean>((resolve) => {
    settle?.(false)
    settle = resolve
    current.value = ask
    open.value = true
  })
  const answer = (ok: boolean) => { const s = settle; settle = null; open.value = false; s?.(ok) }
  return { confirm, answer, current, open }
}
