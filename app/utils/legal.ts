/*
 * Legal documents from the API (GET /legal, /legal/{key}, /legal/{key}/versions/{version}) and the
 * small markup their sections are written in:
 *
 *   paragraphs separated by a blank line · "- " starts a list item · **bold** · [text](target)
 *
 * It is parsed into plain data and rendered by <LegalBody> with Vue's own escaping (never v-html), and
 * only https://, mailto: and same-site links become links, so a document can never inject markup.
 */

export type LegalVersionStatus = 'CURRENT' | 'UPCOMING' | 'ARCHIVED'
export type LegalSectionChange = 'ADDED' | 'CHANGED'

export interface ApiLegalVersionRef { version: string; effective_at: string; status: LegalVersionStatus; change_summary: string }
export interface ApiLegalSummary {
  key: string; title: string; summary: string
  current: ApiLegalVersionRef | null; upcoming: ApiLegalVersionRef | null; versions: number
}
export interface ApiLegalSection { id: string; title: string; body: string; change: LegalSectionChange | null }
export interface ApiLegalDocument {
  key: string; title: string; summary: string
  version: string; effective_at: string; status: LegalVersionStatus; change_summary: string
  /** The language `sections` are in: the reader's, or English when this version has no translation yet. */
  locale: string; locales: string[]
  sections: ApiLegalSection[]; removed_sections: { id: string; title: string }[]
  compared_to: string | null; current_version: string | null
  /** Newest first, announced versions included. */
  history: ApiLegalVersionRef[]
}

export type LegalInline =
  | { t: 'text'; v: string }
  | { t: 'bold'; v: string }
  | { t: 'link'; v: string; href: string; site: boolean }
export type LegalBlock = { t: 'p'; parts: LegalInline[] } | { t: 'ul'; items: LegalInline[][] }

const INLINE = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g
const SITE = /^\/[a-z0-9\-/]*(#[a-z0-9-]+)?$|^#[a-z0-9-]+$/
const EXTERNAL = /^(https:\/\/|mailto:)[^\s<>"']+$/

export function parseInline(text: string): LegalInline[] {
  const out: LegalInline[] = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index! > last) out.push({ t: 'text', v: text.slice(last, m.index) })
    if (m[1] !== undefined) out.push({ t: 'bold', v: m[1] })
    else if (SITE.test(m[3]!)) out.push({ t: 'link', v: m[2]!, href: m[3]!, site: true })
    else if (EXTERNAL.test(m[3]!)) out.push({ t: 'link', v: m[2]!, href: m[3]!, site: false })
    else out.push({ t: 'text', v: m[2]! }) // anything else stays plain text
    last = m.index! + m[0].length
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) })
  return out
}

export function parseLegalBody(body: string): LegalBlock[] {
  return body
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk): LegalBlock => {
      const lines = chunk.split('\n')
      if (lines.every((l) => l.startsWith('- '))) return { t: 'ul', items: lines.map((l) => parseInline(l.slice(2).trim())) }
      return { t: 'p', parts: parseInline(lines.join(' ')) }
    })
}

/** Words in a document, for "8 min read" (about 220 words a minute). */
export const legalReadingMinutes = (sections: ApiLegalSection[]) =>
  Math.max(1, Math.round(sections.reduce((n, s) => n + `${s.title} ${s.body}`.split(/\s+/).length, 0) / 220))

/** Search results and tab titles get the title without soft hyphens (set for long German headings). */
export const plainTitle = (s: string) => s.replace(/­/g, '')
