import type { ApiHelpArticle, ApiHelpArticleStats, ApiHelpCenter, ApiHelpFeedback, ApiHelpVote, HelpReason } from '~/utils/api'

/*
 * The help center on /support comes from the API (GET /help), which serves it from its cache and lets
 * browsers keep it for five minutes. It is fetched during server rendering, so the page (and search
 * engines) get the articles in the first response, and once per language per visit after that.
 *
 * "Did this help?": one vote per reader per article. Signed in, the vote is the account's; signed out,
 * a random id kept in this browser stands for the reader, so answering again changes the vote instead
 * of adding one. The answers are remembered here too, so a returning reader sees what they said.
 */
const VISITOR = 'lykpass.help.visitor'
const VOTES = 'lykpass.help.votes'
export interface HelpVote { helpful: boolean; reason: HelpReason | null }

const readJson = <T>(key: string): T | null => { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : null } catch { return null } }
const writeJson = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
const uuid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16) }))
const visitorId = () => {
  let id = readJson<string>(VISITOR)
  if (!id) { id = uuid(); writeJson(VISITOR, id) }
  return id
}

export function useHelpCenter() {
  const api = useApi()
  const { locale } = useI18n()
  return useAsyncData(
    () => `help-center-${locale.value}`,
    async () => (await api.get<ApiHelpCenter>(`/help?lang=${locale.value}`)).data,
    { dedupe: 'defer' },
  )
}

/** The articles with every word typed in their question or answer, found by the API in the page's language. */
export function useHelpSearch() {
  const api = useApi()
  const { locale } = useI18n()
  const finder = useApiSearch<ApiHelpArticle>(async (q) => (await api.get<ApiHelpCenter>(`/help?lang=${locale.value}&q=${encodeURIComponent(q)}`)).data.articles)
  watch(locale, () => { if (finder.active.value) void finder.ask() })
  return finder
}

export function useHelpVotes() {
  const api = useApi()
  const auth = useAuth()
  const votes = useState<Record<string, HelpVote>>('help-votes', () => ({}))
  onMounted(() => { votes.value = readJson<Record<string, HelpVote>>(VOTES) ?? {} })

  /** Send (or change) the answer for one article. Throws ApiError; the caller says what went wrong. */
  const vote = async (key: string, helpful: boolean, details: { reason?: HelpReason | null; comment?: string | null } = {}) => {
    const body = { helpful, visitor_id: visitorId(), ...(helpful ? {} : { reason: details.reason ?? null, comment: details.comment?.trim() || null }) }
    const res = await api.call<ApiHelpVote>(`/help/articles/${encodeURIComponent(key)}/feedback`, { method: 'PUT', body, auth: auth.signedIn.value })
    votes.value = { ...votes.value, [key]: { helpful: res.data.helpful, reason: res.data.reason } }
    writeJson(VOTES, votes.value)
    return res.data
  }
  return { votes, vote }
}

/** Admins only: how helpful each article is, and what readers said. */
export function useHelpAdmin() {
  const api = useApi()
  const stats = ref<ApiHelpArticleStats[] | null>(null)
  const feedback = ref<ApiHelpFeedback[]>([])
  const cursor = ref<string | null>(null)
  const loading = ref(false)
  const failed = ref(false)

  const loadStats = async () => {
    loading.value = true
    failed.value = false
    try { stats.value = (await api.get<ApiHelpArticleStats[]>('/admin/help/articles', true)).data }
    catch { failed.value = true }
    finally { loading.value = false }
  }
  /** What readers said with a comment, latest first; `more` appends the next page. */
  const loadFeedback = async (more = false) => {
    try {
      const q = new URLSearchParams({ limit: '10', with_comment: 'true', ...(more && cursor.value ? { cursor: cursor.value } : {}) })
      const res = await api.get<ApiHelpFeedback[]>(`/admin/help/feedback?${q}`, true)
      feedback.value = more ? [...feedback.value, ...res.data] : res.data
      cursor.value = res.meta.pagination?.next_cursor ?? null
    } catch { failed.value = true }
  }
  const byKey = computed(() => Object.fromEntries((stats.value ?? []).map((s) => [s.key, s])) as Record<string, ApiHelpArticleStats>)
  return { stats, byKey, feedback, hasMore: computed(() => !!cursor.value), loading, failed, loadStats, loadFeedback }
}
