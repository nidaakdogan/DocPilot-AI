import { useState } from 'react'
import { Loader2, Send } from 'lucide-react'
import { api } from '../api/client'
import { Button } from '../components/ui/Button'

const suggestions = [
  'Kaç doküman var?',
  'P.001 nedir?',
  'Kalite Birimi kimden sorumlu?',
  'Dokümanları listele',
]

export function AssistantPage() {
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [messages, setMessages] = useState<
    { role: 'user' | 'ai'; text: string; sources?: string[] }[]
  >([])

  const ask = async (text?: string) => {
    const question = (text ?? input).trim()
    if (!question || busy) return
    setBusy(true)
    setError(null)
    setMessages((prev) => [...prev, { role: 'user', text: question }])
    setInput('')
    try {
      const res = await api.ask(question)
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: res.answer, sources: res.sources },
      ])
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Soru yanıtlanamadı'
      setError(msg)
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: `Yanıt alınamadı: ${msg}. Backend çalışıyor mu? (port 8000)`,
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <p className="text-sm text-slate">
        Yanıtlar SQLite doküman havuzu ve chunk metinlerinden üretilir; kaynak kod/bölüm
        gösterilir.
      </p>

      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => void ask(s)}
            className="rounded-md border border-line bg-white px-3 py-1.5 text-xs text-slate transition hover:border-teal hover:text-teal"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="min-h-[360px] space-y-3 rounded-xl border border-line bg-white p-5">
        {messages.length === 0 ? (
          <p className="text-sm text-slate">
            Örn: “kaç tane doküman var?” — gerçek havuz sayısını ve kod listesini verir.
          </p>
        ) : (
          messages.map((m, i) => (
            <div
              key={i}
              className={`rounded-lg px-4 py-3 text-sm whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-8 bg-teal text-white'
                  : 'mr-8 border border-line bg-surface text-ink'
              }`}
            >
              <p>{m.text}</p>
              {m.sources && m.sources.length > 0 ? (
                <ul className="mt-2 space-y-1 border-t border-line/60 pt-2 text-xs text-teal">
                  {m.sources.map((s) => (
                    <li key={s}>↗ {s}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))
        )}
        {busy ? (
          <p className="flex items-center gap-2 text-sm text-slate">
            <Loader2 size={14} className="animate-spin" />
            Havuz taranıyor…
          </p>
        ) : null}
      </div>

      {error ? <p className="text-sm text-coral">{error}</p> : null}

      <div className="flex gap-2">
        <input
          className="flex-1 rounded-lg border border-line bg-white px-4 py-2.5 text-sm outline-none focus:border-teal"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void ask()}
          placeholder="Dokümanlarınıza soru sorun…"
          disabled={busy}
        />
        <Button onClick={() => void ask()} disabled={busy || !input.trim()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          Sor
        </Button>
      </div>
    </div>
  )
}
