import { CheckCircle2, XCircle } from 'lucide-react'

const checks = [
  { doc: 'P.001', item: 'Üst bilgi / logo konumu', ok: true },
  { doc: 'P.001', item: 'Revizyon tablosu', ok: true },
  { doc: 'F.022', item: 'Onay imza bloğu', ok: false },
  { doc: 'T.008', item: 'Sayfa numarası biçimi', ok: true },
  { doc: 'P.031', item: 'Zorunlu alan: Hazırlayan', ok: false },
  { doc: 'P.014', item: 'Referans listesi formatı', ok: true },
]

export function TemplatePage() {
  const fail = checks.filter((c) => !c.ok).length
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-white p-5">
        <p className="font-display text-lg font-semibold">
          Şablon ve biçim kontrolü tamamlandı
        </p>
        <p className="mt-1 text-sm text-slate">
          {checks.length} kontrol · {fail} uyumsuzluk · eksik alan ve imza denetimi dahil
        </p>
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <ul className="divide-y divide-line">
          {checks.map((c, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3 text-sm">
              {c.ok ? (
                <CheckCircle2 size={18} className="text-risk-low" />
              ) : (
                <XCircle size={18} className="text-coral" />
              )}
              <span className="w-16 font-semibold text-teal">{c.doc}</span>
              <span className="text-ink">{c.item}</span>
              <span className="ml-auto text-xs text-slate">
                {c.ok ? 'Uygun' : 'Düzeltme gerekli'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
