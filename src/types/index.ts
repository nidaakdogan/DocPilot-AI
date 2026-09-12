export type RiskLevel = 'low' | 'medium' | 'high'
export type DocStatus = 'Yayında' | 'Taslak' | 'Onay Bekliyor' | 'Arşiv'
export type MatchStatus = 'pending' | 'approved' | 'rejected' | 'edited'
export type AlertSeverity = 'info' | 'warning' | 'critical'

export interface DocumentMeta {
  id: string
  code: string
  name: string
  type: 'Word' | 'PDF' | 'Excel'
  revision: string
  revisionDate: string
  status: DocStatus
  owner: string
  pages: number
  department: string
}

export interface MatchProposal {
  id: string
  documentId: string
  documentCode: string
  documentName: string
  revision: string
  page: number
  section: string
  oldText: string
  newText: string
  reason: string
  risk: RiskLevel
  status: MatchStatus
  openUrl: string
  excluded?: boolean
  excludeReason?: string
}

export interface AnalysisSummary {
  scanned: number
  affected: number
  candidates: number
  proposed: number
  excluded: number
}

export interface AuditEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  detail: string
  documentCode?: string
}

export interface AlertItem {
  id: string
  severity: AlertSeverity
  title: string
  detail: string
  time: string
  module: string
}

export interface ApprovalItem {
  id: string
  title: string
  documentCode: string
  requester: string
  type: string
  status: 'Bekliyor' | 'Onaylandı' | 'Reddedildi'
  createdAt: string
}

export interface DraftResult {
  fileName: string
  revision: string
  revisionDate: string
  revisionNote: string
  status: DocStatus
  validations: { label: string; ok: boolean }[]
}
