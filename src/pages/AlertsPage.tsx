import { alerts } from '../data/mock'

const severityStyle = {
  critical: 'border-risk-high/30 bg-risk-high/5 text-risk-high',
  warning: 'border-risk-mid/30 bg-risk-mid/5 text-risk-mid',
  info: 'border-teal/25 bg-mist text-teal',
} as const

export function AlertsPage() {
  return (
    <div className="space-y-3">
      {alerts.map((a) => (
        <article key={a.id} className="rounded-xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${severityStyle[a.severity]}`}
            >
              {a.severity === 'critical'
                ? 'Kritik'
                : a.severity === 'warning'
                  ? 'Uyarı'
                  : 'Bilgi'}
            </span>
            <span className="text-xs text-slate">{a.module}</span>
            <span className="ml-auto text-xs text-slate">{a.time}</span>
          </div>
          <h3 className="font-display mt-2 font-semibold text-ink">{a.title}</h3>
          <p className="mt-1 text-sm text-slate">{a.detail}</p>
        </article>
      ))}
    </div>
  )
}
