import type { RiskLevel } from '../../types'

const riskMap: Record<RiskLevel, { label: string; className: string }> = {
  low: { label: 'Düşük', className: 'bg-risk-low/10 text-risk-low border-risk-low/25' },
  medium: {
    label: 'Orta',
    className: 'bg-risk-mid/10 text-risk-mid border-risk-mid/30',
  },
  high: {
    label: 'Yüksek',
    className: 'bg-risk-high/10 text-risk-high border-risk-high/30',
  },
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const r = riskMap[risk]
  return (
    <span
      className={`inline-flex items-center rounded border px-2.5 py-1 text-xs font-semibold tracking-wide ${r.className}`}
    >
      Risk: {r.label}
    </span>
  )
}

export function StatusBadge({
  status,
}: {
  status: string
}) {
  const map: Record<string, string> = {
    Yayında: 'bg-risk-low/10 text-risk-low border-risk-low/25',
    Taslak: 'bg-teal/10 text-teal border-teal/25',
    'Onay Bekliyor': 'bg-gold/15 text-ink-soft border-gold/40',
    Arşiv: 'bg-slate/10 text-slate border-slate/25',
    pending: 'bg-sand text-ink-soft border-line',
    approved: 'bg-risk-low/10 text-risk-low border-risk-low/25',
    rejected: 'bg-risk-high/10 text-risk-high border-risk-high/25',
    edited: 'bg-teal/10 text-teal border-teal/25',
    Bekliyor: 'bg-gold/15 text-ink-soft border-gold/40',
  }
  const labels: Record<string, string> = {
    pending: 'Bekliyor',
    approved: 'Onaylandı',
    rejected: 'Reddedildi',
    edited: 'Düzenlendi',
  }
  return (
    <span
      className={`inline-flex items-center rounded border px-2.5 py-1 text-xs font-semibold ${map[status] ?? 'bg-mist text-slate border-line'}`}
    >
      {labels[status] ?? status}
    </span>
  )
}
