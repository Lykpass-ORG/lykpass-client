import type { ApiAuditChange, ApiAuditEntry } from '~/utils/api'

/**
 * How an audit entry reads, shared by the organizer's Activity log and the LykPass admin trail:
 * days and times in the reader's own clock, values the way a person would write them, and the CSV.
 */
export function useAuditFormat() {
  const { t } = useI18n()
  // The reader's own clock: an owner in Berlin reads Berlin times, whatever the events' time zones are.
  const zone = import.meta.client ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined

  const dayKey = (iso: string) => fmtDate(iso, { year: 'numeric', month: '2-digit', day: '2-digit' }, zone)
  const dayTitle = (iso: string) => {
    const key = dayKey(iso)
    const now = new Date()
    if (key === dayKey(now.toISOString())) return t('audit.today')
    if (key === dayKey(new Date(now.getTime() - 86_400_000).toISOString())) return t('audit.yesterday')
    return fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: new Date(iso).getFullYear() === now.getFullYear() ? undefined : 'numeric' }, zone)
  }
  /** Entries in order, cut into days. */
  const byDay = (entries: ApiAuditEntry[]) => {
    const out: { key: string; title: string; items: ApiAuditEntry[] }[] = []
    for (const e of entries) {
      const key = dayKey(e.occurred_at)
      const last = out[out.length - 1]
      if (last?.key === key) last.items.push(e)
      else out.push({ key, title: dayTitle(e.occurred_at), items: [e] })
    }
    return out
  }
  const time = (iso: string) => fmtDate(iso, { hour: '2-digit', minute: '2-digit' }, zone)
  const fullTime = (iso: string) => fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }, zone)

  const device = (ua: string | null) => {
    if (!ua) return ''
    const d = describeDevice(ua)
    return d.browser && d.os ? t('audit.browserOn', { browser: d.browser, os: d.os }) : d.browser || d.os || t('audit.unknownDevice')
  }
  const isMobile = (ua: string | null) => !!ua && describeDevice(ua).mobile

  const blank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)
  /** A change whose words weren't kept (long text, or a whole block such as an FAQ list). */
  const longText = (c: ApiAuditChange) => c.format === 'long_text' || (typeof c.after === 'object' && c.after !== null && !Array.isArray(c.after)) || (typeof c.before === 'object' && c.before !== null && !Array.isArray(c.before))
  /** One side of a change, the way a person would write it. */
  const show = (c: ApiAuditChange, v: unknown): string => {
    if (blank(v)) return t('audit.empty')
    switch (c.format) {
      case 'money': return typeof v === 'number' && c.currency ? fmtNaira(fromMinor(v, c.currency), c.currency) : String(v)
      case 'datetime': return typeof v === 'string' ? fmtDate(v, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }, zone) : String(v)
      case 'number': return typeof v === 'number' ? fmtNumber(v) : String(v)
      case 'list': return Array.isArray(v) ? v.join(', ') : String(v)
    }
    if (typeof v === 'boolean') return v ? t('audit.yes') : t('audit.no')
    if (typeof v === 'object') return t('audit.updated')
    return String(v)
  }
  const changeLine = (c: ApiAuditChange) => (longText(c) ? `${c.label}: ${t('audit.updated')}` : `${c.label}: ${show(c, c.before)} → ${show(c, c.after)}`)

  /** The entries as a spreadsheet (the byte-order mark makes Excel read accents and currency signs right). */
  const downloadCsv = (rows: ApiAuditEntry[], name: string, extra: { head: string; cell: (e: ApiAuditEntry) => string }[] = []) => {
    const cell = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
    const head = [...['date', 'time', 'person', 'email'].map((k) => t(`audit.csv.${k}`)), ...extra.map((x) => x.head), ...['action', 'category', 'changes', 'important', 'ip', 'device', 'reference'].map((k) => t(`audit.csv.${k}`))]
    const lines = rows.map((e) => [
      fmtDate(e.occurred_at, { year: 'numeric', month: '2-digit', day: '2-digit' }, zone),
      fmtDate(e.occurred_at, { hour: '2-digit', minute: '2-digit', second: '2-digit' }, zone),
      e.actor.name, e.actor.email ?? '', ...extra.map((x) => x.cell(e)),
      e.summary, t(`audit.categories.${e.category}`), e.changes.map(changeLine).join(' | '),
      e.severity === 'CRITICAL' ? t('audit.yes') : '', e.ip_address ?? '', device(e.user_agent), e.request_id ?? e.id,
    ].map((v) => cell(String(v))).join(','))
    const blob = new Blob(['﻿' + [head.map(cell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  /** Midnight (the reader's) at the start of a period, as the API's `since`. */
  const since = (p: AuditPeriod): string | undefined => {
    if (p === 'any') return undefined
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - { today: 0, d7: 6, d30: 29, d90: 89, y1: 364 }[p])
    return d.toISOString()
  }

  return { zone, dayKey, dayTitle, byDay, time, fullTime, device, isMobile, blank, longText, show, downloadCsv, since }
}

export type AuditPeriod = 'any' | 'today' | 'd7' | 'd30' | 'd90' | 'y1'
export const auditPeriods: AuditPeriod[] = ['any', 'today', 'd7', 'd30', 'd90', 'y1']
