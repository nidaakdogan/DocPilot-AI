import { useApp } from '../context/AppContext'

export function HistoryPage() {
  const { auditLog, refreshAudit } = useApp()

  return (
    <div className="space-y-3">
      <button
        type="button"
        className="text-sm font-medium text-teal hover:underline"
        onClick={() => void refreshAudit()}
      >
        Yenile
      </button>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <ul className="divide-y divide-line">
          {auditLog.map((e) => (
            <li key={e.id} className="px-5 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-ink">{e.action}</p>
                <time className="text-xs text-slate">{e.timestamp}</time>
              </div>
              <p className="mt-1 text-sm text-slate">{e.detail}</p>
              <p className="mt-1 text-xs text-teal">
                {e.actor}
                {e.document_code ? ` · ${e.document_code}` : ''}
              </p>
            </li>
          ))}
          {auditLog.length === 0 ? (
            <li className="px-5 py-8 text-sm text-slate">Henüz kayıt yok.</li>
          ) : null}
        </ul>
      </div>
    </div>
  )
}
