import { Copy, PauseCircle, PlayCircle, Rocket, Trash2, Undo2 } from 'lucide-vue-next'
import type { LykEvent, PublishBlocker } from '~/types'
import { NETWORK_ERROR } from '~/utils/api'

/** Where an organizer's event stands, as one word for its badge. Checked in this order. */
export type OrgEventState = 'draft' | 'cancelled' | 'ended' | 'paused' | 'soldOut' | 'onSale'
export function orgEventState(e: LykEvent, now = Date.now()): OrgEventState {
  if (e.status === 'draft') return 'draft'
  if (e.status === 'cancelled') return 'cancelled'
  if (new Date(e.endsAt).getTime() < now) return 'ended'
  if (e.salesPaused) return 'paused'
  const open = e.tiers.filter((t) => !t.hidden)
  if (open.length && open.every((t) => t.remaining <= 0)) return 'soldOut'
  return 'onSale'
}

/** What the API said, in the reader's language; our own words only when it could not be reached or said nothing. */
export const apiMessage = (e: unknown) => {
  if (isApiError(e) && e.code !== NETWORK_ERROR && e.message) return e.message
  return tr(isApiError(e) && e.code === NETWORK_ERROR ? 'auth.err.network' : 'auth.err.generic')
}
/** `data.missing` of an EVENT_NOT_READY answer (or the single cause of EVENT_STARTS_IN_PAST), else nothing. */
export const missingFrom = (e: unknown): PublishBlocker[] => {
  if (!isApiError(e)) return []
  if (e.code === 'EVENT_STARTS_IN_PAST') return ['starts_at']
  const missing = e.code === 'EVENT_NOT_READY' ? (e.data as { missing?: unknown } | null)?.missing : null
  return Array.isArray(missing) ? missing.filter((m): m is PublishBlocker => ['starts_at', 'tiers', 'venue', 'city'].includes(m as string)) : []
}
/** "a date in the future, a venue": what is missing before publishing, as a phrase. */
export const blockerList = (missing: PublishBlocker[]) => missing.map((m) => tr(`orgEvents.missing.${m}`)).join(', ')

/** The event the "Cancel event" dialog is open for (rendered once per page by <OrgEventCancelDialog>). */
export const useCancelTarget = () => useState<LykEvent | null>('event-cancel-target', () => null)

/**
 * Everything an organizer can do to one of their events from a menu or a button, the same way on the
 * events list and on the manage page: each asks first, shows the API's own message, and says why when
 * it can't be done. `busy` is the id of the event being changed, so its buttons can wait.
 */
export function useEventActions() {
  const store = useMyEvents()
  const toast = useToast()
  const { confirm } = useConfirm()
  const { t } = useI18n()
  const orgPath = useOrgPath()
  const localePath = useLocalePath()
  const abs = useAbsoluteUrl()
  const cancelTarget = useCancelTarget()
  const busy = useState<string | null>('event-action-busy', () => null)

  const fail = (e: unknown) => {
    const missing = missingFrom(e)
    toast.push(missing.length ? t('orgEvents.actions.notReady', { list: blockerList(missing) }) : apiMessage(e), { tone: 'bad' })
  }
  /** One change at a time per page; answers what `fn` answered, or undefined when it failed (the reason is shown). */
  const run = async <T>(e: LykEvent, fn: () => Promise<T>): Promise<T | undefined> => {
    if (busy.value) return undefined
    busy.value = e.id
    try { return await fn() } catch (err) { fail(err); return undefined } finally { busy.value = null }
  }

  const sold = (e: LykEvent) => soldOf(e)
  /** The public address of an event's page, on the site being used right now. */
  const publicUrl = (e: Pick<LykEvent, 'slug'>) => {
    const path = localePath(`/events/${e.slug}`)
    return import.meta.client ? `${window.location.origin}${path}` : abs(path)
  }
  const managePath = (e: Pick<LykEvent, 'slug'>) => orgPath(`/organizer/events/${e.slug}`)
  const copyLink = async (e: LykEvent) => {
    try { await navigator.clipboard.writeText(publicUrl(e)); toast.push(t(e.status === 'draft' ? 'orgEvents.actions.linkCopiedDraft' : 'orgEvents.actions.linkCopied')) }
    catch { toast.push(t('orgEvents.actions.copyFailed'), { tone: 'bad' }) }
  }

  /* Why an action isn't offered, in a sentence, or '' when it is. */
  const deleteBlock = (e: LykEvent) => {
    // Still to be refunded: cancelling comes first. Already cancelled or refunded: the buyers keep their orders.
    if (sold(e) > 0 && e.status !== 'cancelled') return t('orgEvents.actions.why.deleteSold', { n: fmtNumber(sold(e)) }, sold(e))
    return sold(e) > 0 || e.hasBookings ? t('orgEvents.actions.why.deleteBooked') : ''
  }
  const unpublishBlock = (e: LykEvent) => (sold(e) > 0 ? t('orgEvents.actions.why.unpublishSold', { n: fmtNumber(sold(e)) }, sold(e)) : '')
  const cancelBlock = (e: LykEvent) => (e.status === 'draft' ? t('orgEvents.actions.why.cancelDraft') : e.status === 'cancelled' ? t('orgEvents.actions.why.alreadyCancelled') : '')
  const pauseBlock = (e: LykEvent) => {
    const s = orgEventState(e)
    return s === 'draft' ? t('orgEvents.actions.why.pauseDraft') : s === 'cancelled' ? t('orgEvents.actions.why.alreadyCancelled') : s === 'ended' ? t('orgEvents.actions.why.ended') : ''
  }
  const publishBlock = (e: LykEvent) => (e.publishBlockers?.length ? t('orgEvents.actions.notReady', { list: blockerList(e.publishBlockers) }) : '')

  /** Publish a draft. Answers the published event, or undefined (not confirmed, or refused: the reason is shown). */
  const publish = async (e: LykEvent) => {
    const why = publishBlock(e)
    if (why) { toast.push(why, { tone: 'warn' }); return undefined }
    if (!(await confirm({ icon: Rocket, tone: 'neutral', title: t('orgEvents.confirm.publish.title', { title: e.title }), body: t(e.visibility === 'unlisted' ? 'orgEvents.confirm.publish.bodyUnlisted' : 'orgEvents.confirm.publish.body'), confirmLabel: t('orgEvents.actions.publish') }))) return undefined
    const res = await run(e, () => store.publish(e.id))
    if (res) toast.push(res.message || t('orgEvents.actions.published'))
    return res?.event
  }
  const unpublish = async (e: LykEvent) => {
    if (!(await confirm({ icon: Undo2, tone: 'neutral', title: t('orgEvents.confirm.unpublish.title', { title: e.title }), body: t('orgEvents.confirm.unpublish.body'), confirmLabel: t('orgEvents.actions.unpublish') }))) return undefined
    const res = await run(e, () => store.unpublish(e.id))
    if (res) toast.push(res.message || t('orgEvents.actions.unpublished'))
    return res?.event
  }
  /** Make a draft copy and open it. */
  const duplicate = async (e: LykEvent) => {
    if (!(await confirm({ icon: Copy, tone: 'neutral', title: t('orgEvents.confirm.duplicate.title', { title: e.title }), body: t('orgEvents.confirm.duplicate.body'), confirmLabel: t('orgEvents.actions.duplicate') }))) return undefined
    const res = await run(e, () => store.duplicate(e.id))
    if (!res) return undefined
    toast.push(res.message || t('orgEvents.actions.duplicated'))
    await navigateTo(managePath(res.event))
    return res.event
  }
  /** Delete an event nobody holds a ticket for. Answers true once it is gone. */
  const remove = async (e: LykEvent) => {
    if (!(await confirm({ icon: Trash2, tone: 'bad', title: t('orgEvents.confirm.delete.title', { title: e.title }), body: t(e.status === 'draft' ? 'orgEvents.confirm.delete.bodyDraft' : 'orgEvents.confirm.delete.body'), confirmLabel: t('orgEvents.actions.delete') }))) return false
    const message = await run(e, () => store.remove(e.id))
    if (message === undefined) return false
    toast.push(message || t('orgEvents.actions.deleted'))
    return true
  }
  const togglePause = async (e: LykEvent) => {
    const pause = !e.salesPaused
    if (!(await confirm({ icon: pause ? PauseCircle : PlayCircle, tone: 'neutral', title: t(pause ? 'org.event.pause.pauseQ' : 'org.event.pause.resumeQ'), body: t(pause ? 'org.event.pause.pauseDlg' : 'org.event.pause.resumeDlg'), confirmLabel: t(pause ? 'org.event.pause.pauseSales' : 'org.event.pause.resume'), cancelLabel: t('org.event.pause.notNow') }))) return undefined
    const res = await run(e, () => store.setSalesPaused(e.id, pause))
    if (res) toast.push(t(pause ? 'org.event.toast.paused' : 'org.event.toast.resumed'))
    return res?.event
  }
  /** Open the "Cancel event" dialog: cancelling can't be undone, so it asks for a typed word. */
  const askCancel = (e: LykEvent) => { cancelTarget.value = e }

  return { busy, publicUrl, managePath, copyLink, publish, unpublish, duplicate, remove, togglePause, askCancel, deleteBlock, unpublishBlock, cancelBlock, pauseBlock, publishBlock, fail }
}
