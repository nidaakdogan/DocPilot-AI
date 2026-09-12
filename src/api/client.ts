const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://127.0.0.1:8000'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail ?? `API hatası (${res.status})`)
  }
  return res.json() as Promise<T>
}

export interface ApiDocument {
  id: number
  code: string
  name: string
  doc_type: string
  revision: string
  effective_date: string | null
  owner_unit: string | null
  status: string
  file_path: string
  source_system: string
  file_hash: string
  last_synced_at: string
  parent_document_id: number | null
}

export interface ApiProposal {
  id: number
  document_id: number
  chunk_id: number
  document_code: string
  document_name: string
  revision: string
  section: string
  article_no: string | null
  page_hint: string | null
  old_text: string
  new_text: string
  reason: string
  risk: 'low' | 'medium' | 'high'
  status: 'pending' | 'approved' | 'rejected' | 'edited'
  excluded: boolean
  exclude_reason: string | null
  open_url: string
}

export interface AnalyzeResult {
  session_id: string
  command: string
  find: string
  replace: string
  summary: {
    scanned: number
    affected: number
    candidates: number
    proposed: number
    excluded: number
  }
  proposals: ApiProposal[]
  excluded: ApiProposal[]
  message: string
}

export interface AuditEntry {
  id: number
  timestamp: string
  actor: string
  action: string
  detail: string
  document_code: string | null
}

export const api = {
  health: () => request<{ ok: boolean }>('/api/health'),
  meta: () => request<Record<string, string>>('/api/meta'),
  documents: () => request<{ items: ApiDocument[]; count: number }>('/api/documents'),
  document: (id: number) =>
    request<{ document: ApiDocument; chunks: unknown[] }>(`/api/documents/${id}`),
  preview: (id: number, chunkId?: number) =>
    request<{ document: ApiDocument; highlight: Record<string, unknown> | null }>(
      `/api/documents/${id}/preview${chunkId ? `?chunk_id=${chunkId}` : ''}`,
    ),
  analyze: (command: string) =>
    request<AnalyzeResult>('/api/bulk-update/analyze', {
      method: 'POST',
      body: JSON.stringify({ command }),
    }),
  updateProposal: (id: number, status: string, new_text?: string) =>
    request<{
      proposal: ApiProposal
      drafts: Array<{
        document_id: number
        file_name: string
        revision: string
        revision_date: string
        revision_note: string
        status: string
        validations: { label: string; ok: boolean }[]
        publish_blocked: boolean
        download_url?: string
        replacements_applied?: number
      }>
      message: string
    }>(`/api/bulk-update/proposals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, new_text }),
    }),
  bulkStatus: (session_id: string, status: string, document_code?: string) =>
    request<{
      updated: number
      drafts: Array<{
        document_id: number
        file_name: string
        revision: string
        revision_date: string
        revision_note: string
        status: string
        validations: { label: string; ok: boolean }[]
        publish_blocked: boolean
        download_url?: string
        replacements_applied?: number
      }>
      message: string
    }>('/api/bulk-update/bulk-status', {
      method: 'POST',
      body: JSON.stringify({ session_id, status, document_code }),
    }),
  createDrafts: (session_id: string) =>
    request<{
      drafts: Array<{
        document_id: number
        file_name: string
        revision: string
        revision_date: string
        revision_note: string
        status: string
        validations: { label: string; ok: boolean }[]
        publish_blocked: boolean
      }>
      message: string
    }>('/api/bulk-update/create-drafts', {
      method: 'POST',
      body: JSON.stringify({ session_id }),
    }),
  ask: (question: string) =>
    request<{ answer: string; sources: string[] }>('/api/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  auditLog: () => request<{ items: AuditEntry[] }>('/api/audit-log'),
  fileUrl: (id: number) => `${API_BASE}/api/documents/${id}/file`,
}
