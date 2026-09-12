import { Bell, Search } from 'lucide-react'

export function TopBar({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line/80 bg-surface/85 px-8 py-4 backdrop-blur-md">
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-base text-slate">{subtitle}</p> : null}
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-md border border-line bg-white px-3 py-2 md:flex">
          <Search size={16} className="text-slate" />
          <input
            className="w-48 bg-transparent text-base outline-none placeholder:text-slate/60"
            placeholder="Doküman veya kod ara…"
            aria-label="Ara"
          />
        </div>
        <button
          type="button"
          className="relative rounded-md border border-line bg-white p-2 text-slate transition hover:border-teal-light hover:text-teal"
          aria-label="Bildirimler"
        >
          <Bell size={18} />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-sm bg-coral" />
        </button>
        <div className="flex items-center gap-2 rounded-md border border-line bg-white py-1.5 pl-1.5 pr-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-teal text-xs font-semibold text-white">
            NA
          </div>
          <div className="hidden leading-tight sm:block">
            <p className="text-base font-medium text-ink">Nida Akdoğan</p>
            <p className="text-xs text-slate">DOC A.Ş</p>
          </div>
        </div>
      </div>
    </header>
  )
}
