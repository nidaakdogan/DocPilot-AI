import { RefreshCw } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../api/client'
import { Button } from '../components/ui/Button'
import { StatusBadge } from '../components/ui/Badge'

export function DocumentsPage() {
  const { documents, loadingDocs, refreshDocuments, apiOnline, apiError } = useApp()
  const published = documents.filter((d) => d.status === 'Yayında')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate">
            ZIP paketinden seed edilen doküman havuzu ·{' '}
            {loadingDocs ? 'yükleniyor…' : `${published.length} kayıt`}
          </p>
          {!apiOnline ? (
            <p className="mt-1 text-sm text-coral">
              API kapalı{apiError ? `: ${apiError}` : ''}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate">
              Kaynak: LocalDocumentProvider · dosyalar data/documents · metadata SQLite
            </p>
          )}
        </div>
        <Button variant="secondary" onClick={() => void refreshDocuments()}>
          <RefreshCw size={16} />
          Yenile
        </Button>
      </div>

      <div className="overflow-x-auto overflow-hidden rounded-xl border border-line bg-white">
        <table className="w-full min-w-[960px] text-left text-base">
          <thead className="border-b border-line bg-mist/40 text-sm uppercase tracking-wider text-slate">
            <tr>
              <th className="px-4 py-3 font-semibold">Kod</th>
              <th className="px-4 py-3 font-semibold">Ad</th>
              <th className="px-4 py-3 font-semibold">Tür</th>
              <th className="px-4 py-3 font-semibold">Rev</th>
              <th className="px-4 py-3 font-semibold">Yürürlük</th>
              <th className="px-4 py-3 font-semibold">Birim</th>
              <th className="px-4 py-3 font-semibold">Durum</th>
              <th className="px-4 py-3 font-semibold">Kaynak</th>
              <th className="px-4 py-3 font-semibold">Hash</th>
              <th className="px-4 py-3 font-semibold">Dosya</th>
            </tr>
          </thead>
          <tbody>
            {published.map((d) => (
              <tr key={d.id} className="border-b border-line/60 hover:bg-mist/30">
                <td className="px-4 py-3 font-semibold text-teal">{d.code}</td>
                <td className="px-4 py-3 text-ink">{d.name}</td>
                <td className="px-4 py-3 text-slate">{d.doc_type}</td>
                <td className="px-4 py-3 text-slate">{d.revision}</td>
                <td className="px-4 py-3 text-slate">{d.effective_date ?? '—'}</td>
                <td className="px-4 py-3 text-slate">{d.owner_unit ?? '—'}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={d.status} />
                </td>
                <td className="px-4 py-3 text-xs text-slate">{d.source_system}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate">
                  {d.file_hash.slice(0, 10)}…
                </td>
                <td className="px-4 py-3">
                  <a
                    className="text-teal hover:underline"
                    href={api.fileUrl(d.id)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    İndir
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
