/**
 * Smart Enter in every form: pressing Enter in a field moves to the next field that is still empty,
 * and only sends the form once there is nothing left to fill in.
 *
 * - Fields after the current one come first, in page order; an empty optional field is offered once
 *   on the way down, and pressing Enter in it while it is still empty moves on.
 * - When nothing below is empty, a *required* field left empty above is visited before sending.
 * - Left alone: textareas (Enter is a new line), pickers that use Enter themselves, IME composition,
 *   Enter with a modifier key, and any form marked `data-enter-submit`.
 *
 * One listener on the document, so new forms get it without doing anything.
 */
const SKIP_TYPES = new Set(['hidden', 'checkbox', 'radio', 'file', 'submit', 'button', 'reset', 'image', 'range', 'color'])
type Field = HTMLInputElement | HTMLTextAreaElement

const fillable = (el: Element): el is Field => {
  if (el instanceof HTMLInputElement) { if (SKIP_TYPES.has(el.type)) return false } else if (!(el instanceof HTMLTextAreaElement)) return false
  if (el.disabled || el.readOnly || el.closest('[inert], [aria-hidden="true"]')) return false
  return el.getClientRects().length > 0 // on screen, not display:none
}
const isEmpty = (el: Field) => el.value.trim() === ''
const isRequired = (el: Field) => el.required || el.getAttribute('aria-required') === 'true'

export default defineNuxtPlugin(() => {
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return
    const el = e.target
    if (!(el instanceof HTMLInputElement) || SKIP_TYPES.has(el.type)) return
    // A field that opens a list uses Enter to pick from it.
    if (el.getAttribute('role') === 'combobox' || el.hasAttribute('aria-autocomplete') || el.hasAttribute('list')) return
    const form = el.form
    if (!form || form.hasAttribute('data-enter-submit')) return
    const fields = Array.from(form.elements).filter(fillable)
    const at = fields.indexOf(el)
    if (at < 0) return
    const next = fields.slice(at + 1).find(isEmpty) ?? fields.slice(0, at).find((f) => isEmpty(f) && isRequired(f))
    if (!next) return // everything is filled in: Enter sends the form as usual
    e.preventDefault()
    next.focus()
    next.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  })
})
