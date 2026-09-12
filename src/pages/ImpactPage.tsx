const impacts = [
  {
    change: 'Kalite Birimi → Kalite Güvence Birimi',
    affected: ['P.001', 'P.014', 'T.008', 'P.003', 'P.021', 'T.015', 'P.009', 'P.031'],
    refs: 18,
    risk: 'Orta',
  },
  {
    change: 'P.001 saklama süresi 5 → 7 yıl',
    affected: ['P.003', 'F.022', 'L.004'],
    refs: 6,
    risk: 'Yüksek',
  },
]

export function ImpactPage() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate">
        Bir revizyonun referans verdiği ve ondan etkilenen dokümanlar.
      </p>
      {impacts.map((item) => (
        <article key={item.change} className="rounded-xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-ink">{item.change}</h3>
            <span className="rounded border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs font-semibold">
              Risk: {item.risk}
            </span>
          </div>
          <p className="mt-2 text-sm text-slate">{item.refs} çapraz referans etkilenebilir</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {item.affected.map((code) => (
              <span
                key={code}
                className="rounded-md border border-line bg-mist/50 px-2.5 py-1 text-xs font-semibold text-teal"
              >
                {code}
              </span>
            ))}
          </div>
        </article>
      ))}
    </div>
  )
}
