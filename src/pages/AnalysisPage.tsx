const contradictions = [
  {
    id: 1,
    severity: 'Yüksek',
    docs: 'P.001 ↔ P.003',
    detail:
      'P.001 saklama süresini 5 yıl, P.003 aynı kayıt türü için 7 yıl olarak tanımlıyor.',
  },
  {
    id: 2,
    severity: 'Orta',
    docs: 'T.015 ↔ P.014',
    detail:
      'Serbest bırakma imza yetkisi T.015’te birim yöneticisi, P.014’te süreç sahibi olarak geçiyor.',
  },
  {
    id: 3,
    severity: 'Düşük',
    docs: 'P.021 ↔ L.004',
    detail: 'Tedarikçi listesi kodlama biçimi doküman listesi ile uyuşmuyor.',
  },
]

export function AnalysisPage() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate">
        Dokümanlar arası çelişki, tutarsız tanım ve çapraz referans analizi.
      </p>
      <div className="space-y-3">
        {contradictions.map((c) => (
          <article key={c.id} className="rounded-xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-ink">{c.docs}</h3>
              <span
                className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                  c.severity === 'Yüksek'
                    ? 'border-risk-high/30 text-risk-high bg-risk-high/10'
                    : c.severity === 'Orta'
                      ? 'border-risk-mid/30 text-risk-mid bg-risk-mid/10'
                      : 'border-risk-low/30 text-risk-low bg-risk-low/10'
                }`}
              >
                {c.severity}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate">{c.detail}</p>
          </article>
        ))}
      </div>
    </div>
  )
}
