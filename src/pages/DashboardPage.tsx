import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Bell } from 'lucide-react'
import { alerts } from '../data/mock'
import { useApp } from '../context/AppContext'

export function DashboardPage() {
  const { documents, auditLog, apiOnline } = useApp()
  const published = documents.filter((d) => d.status === 'Yayında').length
  const pending = documents.filter((d) => d.status === 'Onay Bekliyor').length
  const criticalAlerts = alerts.filter((a) => a.severity === 'critical').length

  const metrics = [
    {
      label: 'Doküman havuzu',
      value: published,
      hint: 'yayınlanan QMS',
      to: '/dokumanlar',
    },
    {
      label: 'Onay bekleyen',
      value: pending,
      hint: 'taslak / revizyon',
      to: '/onay',
    },
    {
      label: 'Açık uyarı',
      value: alerts.length,
      hint: criticalAlerts ? `${criticalAlerts} kritik` : 'izlemde',
      to: '/uyarilar',
    },
    {
      label: 'Sistem',
      value: apiOnline ? 'Aktif' : 'Kapalı',
      hint: apiOnline ? 'API bağlı' : 'Backend gerekli',
      to: '/asistan',
      isStatus: true,
    },
  ]

  return (
    <div className="w-full space-y-8">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex w-full flex-wrap items-end justify-between gap-4 border-b border-line pb-6"
      >
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Operasyon özeti
          </h2>
          <p className="mt-1.5 max-w-2xl text-base leading-relaxed text-slate">
            Doküman sağlığı, onay kuyruğu ve son işlemler tek bakışta. Yapay zekâ önerir;
            insan onaylar.
          </p>
        </div>
        <Link
          to="/toplu-guncelleme"
          className="inline-flex shrink-0 items-center gap-2 rounded-md bg-teal px-4 py-2.5 text-base font-semibold text-white transition hover:bg-teal-mid"
        >
          Yeni toplu güncelleme
          <ArrowRight size={16} />
        </Link>
      </motion.section>

      <section className="grid w-full gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 * i }}
            className="min-w-0"
          >
            <Link
              to={m.to}
              className="block h-full bg-white px-5 py-4 transition hover:bg-mist/40"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-slate">
                {m.label}
              </p>
              <p
                className={`font-display mt-2 font-semibold text-ink ${
                  m.isStatus ? 'text-xl' : 'text-3xl'
                } ${m.isStatus && !apiOnline ? 'text-coral' : ''}`}
              >
                {m.value}
              </p>
              <p className="mt-1 text-xs text-slate">{m.hint}</p>
            </Link>
          </motion.div>
        ))}
      </section>

      <section className="grid w-full gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display flex items-center gap-2 text-base font-semibold text-ink">
              <Bell size={15} className="text-slate" />
              Öncelikli uyarılar
            </h3>
            <Link to="/uyarilar" className="text-xs font-medium text-teal hover:underline">
              Tümü
            </Link>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {alerts.slice(0, 4).map((a) => (
              <li key={a.id} className="py-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-sm ${
                      a.severity === 'critical'
                        ? 'bg-coral'
                        : a.severity === 'warning'
                          ? 'bg-gold'
                          : 'bg-teal-light'
                    }`}
                  />
                  <p className="text-sm font-medium text-ink">{a.title}</p>
                </div>
                <p className="mt-1 pl-3.5 text-xs leading-relaxed text-slate">{a.detail}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-ink">Son işlemler</h3>
            <Link to="/gecmis" className="text-xs font-medium text-teal hover:underline">
              Tümü
            </Link>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {auditLog.slice(0, 5).map((e) => (
              <li key={e.id} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 text-sm font-medium text-ink">{e.action}</p>
                  <time className="shrink-0 text-xs text-slate">{e.timestamp}</time>
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate">{e.detail}</p>
              </li>
            ))}
            {auditLog.length === 0 ? (
              <li className="py-4 text-sm text-slate">Henüz işlem kaydı yok.</li>
            ) : null}
          </ul>
        </div>
      </section>
    </div>
  )
}
