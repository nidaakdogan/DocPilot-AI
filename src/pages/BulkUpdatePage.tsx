import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  CheckCheck,
  ExternalLink,
  Filter,
  Loader2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import type { ApiProposal } from '../api/client'
import { api } from '../api/client'
import { Button } from '../components/ui/Button'
import { RiskBadge, StatusBadge } from '../components/ui/Badge'

function SummaryStat({
  label,
  value,
  accent,
}: {
  label: string
  value: number
  accent?: string
}) {
  return (
    <div className="rounded-lg border border-line bg-white px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wider text-slate">{label}</p>
      <p className={`font-display mt-1 text-3xl font-semibold ${accent ?? 'text-ink'}`}>
        {value}
      </p>
    </div>
  )
}

function shortLocation(match: ApiProposal): string {
  const section = (match.section || '').replace(/\s+/g, ' ').trim()
  // Prefer a short bit: "Tablo 2" if present
  const table = section.match(/Tablo\s+\d+/i)?.[0]
  if (table) return `${match.document_code}, ${table}`
  if (match.article_no) return `${match.document_code}, madde ${match.article_no}`
  if (section && section !== 'Genel') {
    const short = section.length > 42 ? `${section.slice(0, 40)}…` : section
    return `${match.document_code}, ${short}`
  }
  return match.document_code
}

/** Pick the replaced fragment without long/jargon reasons. */
function changeHint(match: ApiProposal): string {
  const oldT = match.old_text
  const newT = match.new_text
  // Find first differing substring pair of reasonable length
  let i = 0
  while (i < oldT.length && i < newT.length && oldT[i] === newT[i]) i++
  let j = 0
  while (
    j < oldT.length - i &&
    j < newT.length - i &&
    oldT[oldT.length - 1 - j] === newT[newT.length - 1 - j]
  ) {
    j++
  }
  const from = oldT.slice(i, oldT.length - j).trim()
  const to = newT.slice(i, newT.length - j).trim()
  if (from && to && from.length < 80 && to.length < 80) {
    return `“${from}” → “${to}”`
  }
  return 'Metin güncellenecek.'
}

function MatchCard({
  match,
  draftId,
  onOpen,
}: {
  match: ApiProposal
  draftId?: number
  onOpen: (m: ApiProposal) => void
}) {
  const { setMatchStatus } = useApp()
  const [busy, setBusy] = useState(false)

  const act = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  const downloadId = draftId ?? match.document_id
  const isApproved = match.status === 'approved' || match.status === 'edited'

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-line bg-white p-5 transition hover:border-teal-light/60"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink">
            {match.document_code} {match.document_name}
          </h3>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate">
            <span>Revizyon: {match.revision}</span>
            <span>{shortLocation(match)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <RiskBadge risk={match.risk} />
          <StatusBadge status={match.status} />
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-md border border-line/80 bg-sand/40 p-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate">
            Şimdi
          </p>
          <p className="text-sm leading-relaxed text-ink-soft">
            “
            {match.old_text.split(/(Kalite Birimi)/gi).map((part, i) =>
              /Kalite Birimi/i.test(part) ? (
                <mark key={i} className="highlight-match bg-transparent font-semibold">
                  {part}
                </mark>
              ) : (
                <span key={i}>{part}</span>
              ),
            )}
            ”
          </p>
        </div>
        <div className="rounded-md border border-teal/20 bg-mist/50 p-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-teal">
            Olacak
          </p>
          <p className="text-sm leading-relaxed text-ink">“{match.new_text}”</p>
        </div>
      </div>

      <p className="mt-3 text-sm text-slate">{changeHint(match)}</p>

      {isApproved && draftId ? (
        <p className="mt-2 rounded-md border border-teal/20 bg-mist/50 px-3 py-2 text-xs text-teal">
          Onaylandı. Yeni Word hazır — yeşil butondan indirin.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => onOpen(match)}>
          <ExternalLink size={14} />
          Önizle
        </Button>
        {isApproved && draftId ? (
          <Button
            variant="primary"
            size="sm"
            onClick={() => window.open(api.fileUrl(downloadId), '_blank')}
          >
            Yeni Word’ü indir
          </Button>
        ) : null}
        <Button
          variant="success"
          size="sm"
          disabled={busy || match.status === 'approved'}
          onClick={() => act(() => setMatchStatus(match.id, 'approved'))}
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          Onayla
        </Button>
        <Button
          variant="danger"
          size="sm"
          disabled={busy || match.status === 'rejected'}
          onClick={() => act(() => setMatchStatus(match.id, 'rejected'))}
        >
          <X size={14} />
          Reddet
        </Button>
      </div>
    </motion.article>
  )
}

function DocumentPreviewModal({
  match,
  draftId,
  onClose,
}: {
  match: ApiProposal | null
  draftId?: number
  onClose: () => void
}) {
  if (!match) return null
  const downloadId = draftId ?? match.document_id
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-ink/45"
        aria-label="Kapat"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-white shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="font-display text-lg font-semibold">
              {match.document_code} — {match.document_name}
            </p>
            <p className="text-sm text-slate">{shortLocation(match)}</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.open(api.fileUrl(downloadId), '_blank')}
            >
              {draftId ? 'Yeni Word’ü indir' : 'Eski Word’ü indir'}
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X size={16} />
            </Button>
          </div>
        </div>
        <div className="space-y-4 overflow-y-auto bg-sand/30 p-6 font-body text-[15px] leading-7 text-ink-soft">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate">
            Bulunan metin
          </p>
          <p className="rounded-md border border-gold/50 bg-gold-soft/35 px-3 py-2">
            {match.old_text.split(/(Kalite Birimi|Kalite Güvence Birimi)/gi).map((part, i) =>
              /Kalite Birimi|Kalite Güvence Birimi/i.test(part) ? (
                <mark key={i} className="rounded-sm bg-gold px-0.5 font-semibold text-ink">
                  {part}
                </mark>
              ) : (
                <span key={i}>{part}</span>
              ),
            )}
          </p>
          {draftId ? (
            <p className="text-sm text-teal">
              Onaylandı. “Yeni Word’ü indir” güncel dosyayı verir.
            </p>
          ) : (
            <p className="text-sm text-slate">
              Henüz onaylanmadı. İndirirseniz eski (değişmemiş) dosya gelir.
            </p>
          )}
        </div>
      </motion.div>
    </div>
  )
}

export function BulkUpdatePage() {
  const {
    command,
    setCommand,
    analyzing,
    analyzed,
    summary,
    matches,
    excluded,
    selectedDocFilter,
    setSelectedDocFilter,
    runAnalysis,
    resetAnalysis,
    approveByDocument,
    rejectByDocument,
    approveAll,
    rejectAll,
    drafts,
    apiOnline,
    apiError,
  } = useApp()

  const [openMatch, setOpenMatch] = useState<ApiProposal | null>(null)
  const [showExcluded, setShowExcluded] = useState(false)

  const affectedCodes = useMemo(() => {
    return [...new Set(matches.map((m) => m.document_code))].sort()
  }, [matches])

  const filtered = useMemo(() => {
    if (selectedDocFilter === 'all') return matches
    return matches.filter((m) => m.document_code === selectedDocFilter)
  }, [matches, selectedDocFilter])

  const counts = useMemo(() => {
    const approved = matches.filter((m) => m.status === 'approved' || m.status === 'edited')
      .length
    const rejected = matches.filter((m) => m.status === 'rejected').length
    const pending = matches.filter((m) => m.status === 'pending').length
    return { approved, rejected, pending }
  }, [matches])

  const draftByParent = useMemo(() => {
    const map = new Map<number, number>()
    for (const d of drafts) {
      if (d.parent_document_id != null) map.set(d.parent_document_id, d.document_id)
    }
    // also map by code for safety
    const byCode = new Map<string, number>()
    for (const d of drafts) {
      if (d.code) byCode.set(d.code, d.document_id)
    }
    return { byParent: map, byCode }
  }, [drafts])

  const draftIdFor = (m: ApiProposal) =>
    draftByParent.byParent.get(m.document_id) ?? draftByParent.byCode.get(m.document_code)

  return (
    <div className="space-y-6">
      {!apiOnline ? (
        <div className="rounded-lg border border-coral/40 bg-coral/5 px-4 py-3 text-sm text-coral">
          Backend bağlantısı yok. `python -m uvicorn app.main:app --reload --port 8000` ile
          API’yi başlatın.
          {apiError ? ` (${apiError})` : null}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div
          className="relative px-6 py-5"
          style={{
            background: 'linear-gradient(120deg, #0f4c45 0%, #1a6b61 45%, #0f4c45 100%)',
          }}
        >
          <motion.div
            className="absolute -right-8 top-0 h-32 w-32 rounded-full bg-gold/20 blur-2xl"
            animate={{ opacity: [0.3, 0.55, 0.3], scale: [1, 1.08, 1] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gold-soft">
                <ShieldAlert size={14} />
                Onayınız olmadan dosya değişmez
              </p>
              <h2 className="font-display mt-2 text-xl font-semibold text-white md:text-2xl">
                AI önerir, siz onaylarsınız
              </h2>
              <p className="mt-1.5 text-sm text-mist/80">
                Onayladığınız değişiklikler yeni bir Word dosyasına yazılır. Eski dosya
                korunur.
              </p>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/10 px-4 py-3 text-sm text-mist backdrop-blur-sm">
              <p className="font-medium text-white">{counts.approved} onaylı</p>
              <p className="text-mist/70">
                {counts.pending} bekliyor · {counts.rejected} red
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 px-6 py-5">
          <label className="block text-sm font-semibold text-ink" htmlFor="nl-command">
            Değişiklik komutu
          </label>
          <textarea
            id="nl-command"
            rows={3}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            className="w-full resize-y rounded-lg border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/15"
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void runAnalysis()} disabled={analyzing || !command.trim() || !apiOnline}>
              {analyzing ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Taranıyor…
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  Analiz Et
                </>
              )}
            </Button>
            {analyzed ? (
              <Button variant="secondary" onClick={resetAnalysis}>
                Sıfırla
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {analyzing ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="rounded-xl border border-line bg-white p-6"
          >
            <p className="mb-4 font-display text-lg font-semibold text-ink">
              Veritabanındaki aktif dokümanlar taranıyor…
            </p>
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="analyze-shimmer h-10 rounded-md" />
              ))}
            </div>
          </motion.div>
        ) : null}

        {analyzed && summary ? (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div>
              <h2 className="font-display mb-3 text-lg font-semibold">Analiz Sonucu</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <SummaryStat label="Doküman tarandı" value={summary.scanned} />
                <SummaryStat label="Etkilenen doküman" value={summary.affected} accent="text-teal" />
                <SummaryStat label="Aday eşleşme" value={summary.candidates} />
                <SummaryStat label="Değişiklik önerisi" value={summary.proposed} accent="text-teal-mid" />
                <SummaryStat label="Bağlam dışı" value={summary.excluded} accent="text-slate" />
              </div>
            </div>

            <div className="rounded-xl border border-line bg-white p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold">Etkilenen dokümanlar</h2>
                  <p className="text-sm text-slate">Onaylayınca yeni Word hazırlanır</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {counts.pending === 0 && counts.approved > 0 ? (
                    <Button variant="secondary" size="sm" disabled className="!opacity-70">
                      <CheckCheck size={14} />
                      {counts.rejected === 0
                        ? 'Tümü onaylandı'
                        : `${counts.approved} onaylandı`}
                    </Button>
                  ) : (
                    <Button
                      variant="success"
                      size="sm"
                      disabled={counts.pending === 0}
                      onClick={() => void approveAll()}
                    >
                      <CheckCheck size={14} />
                      Tümünü Onayla
                      {counts.pending > 0 ? ` (${counts.pending})` : ''}
                    </Button>
                  )}
                  {counts.pending === 0 && counts.rejected > 0 && counts.approved === 0 ? (
                    <Button variant="secondary" size="sm" disabled className="!opacity-70">
                      <X size={14} />
                      Tümü reddedildi
                    </Button>
                  ) : counts.pending === 0 ? null : (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => void rejectAll()}
                    >
                      <X size={14} />
                      Tümünü Reddet
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDocFilter('all')}
                  className={`rounded-md border px-3 py-1.5 text-sm transition ${
                    selectedDocFilter === 'all'
                      ? 'border-teal bg-mist font-semibold text-teal'
                      : 'border-line bg-white text-slate hover:border-teal-light'
                  }`}
                >
                  <Filter size={13} className="mr-1 inline" />
                  Tümü ({matches.length})
                </button>
                {affectedCodes.map((code) => {
                  const n = matches.filter((m) => m.document_code === code).length
                  return (
                    <div key={code} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedDocFilter(code)}
                        className={`rounded-md border px-3 py-1.5 text-sm transition ${
                          selectedDocFilter === code
                            ? 'border-teal bg-mist font-semibold text-teal'
                            : 'border-line bg-white text-slate hover:border-teal-light'
                        }`}
                      >
                        {code} ({n})
                      </button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="!px-1.5"
                        onClick={() => void approveByDocument(code)}
                      >
                        <Check size={13} className="text-risk-low" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="!px-1.5"
                        onClick={() => void rejectByDocument(code)}
                      >
                        <X size={13} className="text-coral" />
                      </Button>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Referanslı eşleşme listesi</h2>
                <button
                  type="button"
                  className="text-sm font-medium text-teal hover:underline"
                  onClick={() => setShowExcluded((v) => !v)}
                >
                  {showExcluded
                    ? 'Önerileri göster'
                    : `Bağlam dışı bırakılanlar (${excluded.length})`}
                </button>
              </div>

              {showExcluded ? (
                <div className="space-y-3">
                  {excluded.length === 0 ? (
                    <p className="text-sm text-slate">Bu taramada bağlam dışı kayıt yok.</p>
                  ) : (
                    excluded.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-dashed border-line bg-white/70 p-4"
                      >
                        <p className="font-semibold text-ink">
                          {m.document_code} {m.document_name}
                        </p>
                        <p className="mt-1 text-sm text-slate">{m.section}</p>
                        <p className="mt-2 text-sm italic text-ink-soft">“{m.old_text}”</p>
                        <p className="mt-2 text-sm text-slate">
                          <span className="font-semibold">Hariç tutma: </span>
                          {m.exclude_reason}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {filtered.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      draftId={draftIdFor(m)}
                      onOpen={setOpenMatch}
                    />
                  ))}
                </div>
              )}
            </div>

            {drafts.length > 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-teal/25 bg-mist/40 p-5"
              >
                <h2 className="font-display text-lg font-semibold text-teal">
                  Yeni Word dosyaları
                </h2>
                <p className="mt-1 text-sm text-slate">
                  Eski dosyalar aynen durur. Değişiklikleri görmek için buradan indirin.
                </p>
                <div className="mt-4 space-y-3">
                  {drafts.map((d) => (
                    <div key={d.file_name} className="rounded-lg border border-line bg-white p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink">{d.file_name}</p>
                          <p className="mt-1 text-sm text-slate">
                            Rev {d.revision} · {d.revision_date} · {d.status}
                          </p>
                          <p className="mt-1 text-sm text-ink-soft">{d.revision_note}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={d.status} />
                          <Button
                            size="sm"
                            onClick={() =>
                              window.open(api.fileUrl(d.document_id), '_blank')
                            }
                          >
                            Yeni Word’ü indir
                          </Button>
                        </div>
                      </div>
                      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                        {d.validations.map((v) => (
                          <li key={v.label} className="flex items-center gap-2 text-sm text-ink-soft">
                            <Check
                              size={14}
                              className={v.ok ? 'text-risk-low' : 'text-coral'}
                            />
                            {v.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </motion.div>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <DocumentPreviewModal
        match={openMatch}
        draftId={openMatch ? draftIdFor(openMatch) : undefined}
        onClose={() => setOpenMatch(null)}
      />
    </div>
  )
}
