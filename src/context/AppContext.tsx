import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  api,
  type AnalyzeResult,
  type ApiDocument,
  type ApiProposal,
  type AuditEntry,
} from '../api/client'

interface AppState {
  documents: ApiDocument[]
  loadingDocs: boolean
  apiOnline: boolean
  apiError: string | null
  command: string
  analyzing: boolean
  analyzed: boolean
  sessionId: string | null
  summary: AnalyzeResult['summary'] | null
  matches: ApiProposal[]
  excluded: ApiProposal[]
  drafts: Array<{
    document_id: number
    parent_document_id?: number
    code?: string
    file_name: string
    revision: string
    revision_date: string
    revision_note: string
    status: string
    validations: { label: string; ok: boolean }[]
    publish_blocked: boolean
  }>
  auditLog: AuditEntry[]
  selectedDocFilter: string | 'all'
  setCommand: (v: string) => void
  setSelectedDocFilter: (v: string | 'all') => void
  refreshDocuments: () => Promise<void>
  refreshAudit: () => Promise<void>
  runAnalysis: () => Promise<void>
  resetAnalysis: () => void
  setMatchStatus: (id: number, status: string, newText?: string) => Promise<void>
  approveByDocument: (documentCode: string) => Promise<void>
  rejectByDocument: (documentCode: string) => Promise<void>
  approveAll: () => Promise<void>
  rejectAll: () => Promise<void>
  createDrafts: () => Promise<void>
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [documents, setDocuments] = useState<ApiDocument[]>([])
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [apiOnline, setApiOnline] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [command, setCommand] = useState(
    "Tüm dokümanlarda 'Kalite Birimi' ifadesini 'Kalite Güvence Birimi' olarak değiştir.",
  )
  const [analyzing, setAnalyzing] = useState(false)
  const [analyzed, setAnalyzed] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [summary, setSummary] = useState<AnalyzeResult['summary'] | null>(null)
  const [matches, setMatches] = useState<ApiProposal[]>([])
  const [excluded, setExcluded] = useState<ApiProposal[]>([])
  const [drafts, setDrafts] = useState<AppState['drafts']>([])
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([])
  const [selectedDocFilter, setSelectedDocFilter] = useState<string | 'all'>('all')

  const refreshDocuments = useCallback(async () => {
    setLoadingDocs(true)
    try {
      const res = await api.documents()
      setDocuments(res.items)
      setApiOnline(true)
      setApiError(null)
    } catch (e) {
      setApiOnline(false)
      setApiError(e instanceof Error ? e.message : 'API bağlantı hatası')
    } finally {
      setLoadingDocs(false)
    }
  }, [])

  const refreshAudit = useCallback(async () => {
    try {
      const res = await api.auditLog()
      setAuditLog(res.items)
    } catch {
      /* ignore if offline */
    }
  }, [])

  useEffect(() => {
    void refreshDocuments()
    void refreshAudit()
  }, [refreshAudit, refreshDocuments])

  const runAnalysis = useCallback(async () => {
    setAnalyzing(true)
    setAnalyzed(false)
    setDrafts([])
    try {
      const result = await api.analyze(command)
      setSessionId(result.session_id)
      setSummary(result.summary)
      setMatches(result.proposals)
      setExcluded(result.excluded)
      setAnalyzed(true)
      await refreshAudit()
    } catch (e) {
      setApiError(e instanceof Error ? e.message : 'Analiz başarısız')
    } finally {
      setAnalyzing(false)
    }
  }, [command, refreshAudit])

  const resetAnalysis = useCallback(() => {
    setMatches([])
    setExcluded([])
    setSummary(null)
    setAnalyzed(false)
    setDrafts([])
    setSessionId(null)
    setSelectedDocFilter('all')
  }, [])

  const setMatchStatus = useCallback(
    async (id: number, status: string, newText?: string) => {
      const res = await api.updateProposal(id, status, newText)
      setMatches((prev) => prev.map((m) => (m.id === id ? res.proposal : m)))
      if (res.drafts?.length) {
        setDrafts((prev) => {
          const byCode = new Map(prev.map((d) => [d.file_name, d]))
          for (const d of res.drafts) byCode.set(d.file_name, d)
          return [...byCode.values()]
        })
        await refreshDocuments()
      }
      await refreshAudit()
    },
    [refreshAudit, refreshDocuments],
  )

  const approveByDocument = useCallback(
    async (documentCode: string) => {
      if (!sessionId) return
      const res = await api.bulkStatus(sessionId, 'approved', documentCode)
      setMatches((prev) =>
        prev.map((m) =>
          m.document_code === documentCode && m.status === 'pending'
            ? { ...m, status: 'approved' }
            : m,
        ),
      )
      if (res.drafts?.length) {
        setDrafts(res.drafts)
        await refreshDocuments()
      }
      await refreshAudit()
    },
    [refreshAudit, refreshDocuments, sessionId],
  )

  const rejectByDocument = useCallback(
    async (documentCode: string) => {
      if (!sessionId) return
      await api.bulkStatus(sessionId, 'rejected', documentCode)
      setMatches((prev) =>
        prev.map((m) =>
          m.document_code === documentCode && m.status === 'pending'
            ? { ...m, status: 'rejected' }
            : m,
        ),
      )
      await refreshAudit()
    },
    [refreshAudit, sessionId],
  )

  const approveAll = useCallback(async () => {
    if (!sessionId) return
    const res = await api.bulkStatus(sessionId, 'approved')
    setMatches((prev) =>
      prev.map((m) => (m.status === 'pending' ? { ...m, status: 'approved' } : m)),
    )
    if (res.drafts?.length) {
      setDrafts(res.drafts)
      await refreshDocuments()
    }
    await refreshAudit()
  }, [refreshAudit, refreshDocuments, sessionId])

  const rejectAll = useCallback(async () => {
    if (!sessionId) return
    await api.bulkStatus(sessionId, 'rejected')
    setMatches((prev) =>
      prev.map((m) => (m.status === 'pending' ? { ...m, status: 'rejected' } : m)),
    )
    await refreshAudit()
  }, [refreshAudit, sessionId])

  const createDrafts = useCallback(async () => {
    if (!sessionId) return
    const res = await api.createDrafts(sessionId)
    setDrafts(res.drafts)
    await refreshDocuments()
    await refreshAudit()
  }, [refreshAudit, refreshDocuments, sessionId])

  const value = useMemo(
    () => ({
      documents,
      loadingDocs,
      apiOnline,
      apiError,
      command,
      analyzing,
      analyzed,
      sessionId,
      summary,
      matches,
      excluded,
      drafts,
      auditLog,
      selectedDocFilter,
      setCommand,
      setSelectedDocFilter,
      refreshDocuments,
      refreshAudit,
      runAnalysis,
      resetAnalysis,
      setMatchStatus,
      approveByDocument,
      rejectByDocument,
      approveAll,
      rejectAll,
      createDrafts,
    }),
    [
      documents,
      loadingDocs,
      apiOnline,
      apiError,
      command,
      analyzing,
      analyzed,
      sessionId,
      summary,
      matches,
      excluded,
      drafts,
      auditLog,
      selectedDocFilter,
      refreshDocuments,
      refreshAudit,
      runAnalysis,
      resetAnalysis,
      setMatchStatus,
      approveByDocument,
      rejectByDocument,
      approveAll,
      rejectAll,
      createDrafts,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
