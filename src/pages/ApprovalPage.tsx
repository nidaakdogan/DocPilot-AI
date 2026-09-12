import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { StatusBadge } from '../components/ui/Badge'

export function ApprovalPage() {
  const { documents, drafts } = useApp()
  const pendingDocs = documents.filter((d) => d.status === 'Onay Bekliyor' || d.status === 'Taslak')

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-teal/20 bg-mist/50 p-4 text-sm text-ink-soft">
        <strong className="text-teal">Kritik kural:</strong> AI yalnızca değişiklik önerisi
        oluşturur. İnsan onayı olmadan hiçbir doküman değiştirilmez veya yayımlanmaz.
      </div>

      {drafts.length > 0 ? (
        <div className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Bu oturumdaki taslaklar</h2>
          {drafts.map((d) => (
            <article
              key={d.file_name}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-white p-5"
            >
              <div>
                <h3 className="font-display font-semibold text-ink">{d.file_name}</h3>
                <p className="mt-1 text-sm text-slate">
                  Rev {d.revision} · {d.revision_date}
                </p>
              </div>
              <StatusBadge status={d.status} />
            </article>
          ))}
        </div>
      ) : null}

      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold">Havuzdaki bekleyenler</h2>
        {pendingDocs.length === 0 ? (
          <p className="text-sm text-slate">
            Bekleyen taslak yok.{' '}
            <Link to="/toplu-guncelleme" className="text-teal hover:underline">
              Toplu Güncelleme
            </Link>
            ’den onaylayıp taslak oluşturun.
          </p>
        ) : (
          pendingDocs.map((d) => (
            <article
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-white p-5"
            >
              <div>
                <h3 className="font-display font-semibold text-ink">
                  {d.code} {d.name}
                </h3>
                <p className="mt-1 text-sm text-slate">
                  Rev {d.revision} · {d.file_path} · {d.source_system}
                </p>
              </div>
              <StatusBadge status={d.status} />
            </article>
          ))
        )}
      </div>
    </div>
  )
}
