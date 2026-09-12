import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Files,
  Bot,
  ScanSearch,
  FileCheck2,
  Replace,
  GitBranch,
  BadgeCheck,
  Bell,
  History,
  type LucideIcon,
} from 'lucide-react'

const items: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/dokumanlar', label: 'Doküman Havuzu', icon: Files },
  { to: '/asistan', label: 'AI Süreç Asistanı', icon: Bot },
  { to: '/analiz', label: 'Doküman Analizi', icon: ScanSearch },
  { to: '/sablon', label: 'Şablon Kontrolü', icon: FileCheck2 },
  { to: '/toplu-guncelleme', label: 'Toplu Güncelleme', icon: Replace },
  { to: '/etki-analizi', label: 'Etki Analizi', icon: GitBranch },
  { to: '/onay', label: 'Onay Merkezi', icon: BadgeCheck },
  { to: '/uyarilar', label: 'Uyarılar', icon: Bell },
  { to: '/gecmis', label: 'İşlem Geçmişi', icon: History },
]

export function Sidebar() {
  return (
    <aside className="app-sidebar flex h-full w-[288px] shrink-0 flex-col border-r border-white/10 text-white">
      <div className="border-b border-white/15 px-4 py-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gold shadow-sm">
            <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden>
              <path
                d="M8 10h10.5c2.5 0 4.5 2 4.5 4.5S21 19 18.5 19H14"
                stroke="#0B3D37"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M14 19l4 5" stroke="#0B3D37" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-semibold leading-tight text-white">
              DocPilot AI
            </p>
            <p className="mt-0.5 whitespace-nowrap text-xs leading-none tracking-tight text-white/80">
              Kurumsal Süreç ve Doküman Yönetimi
            </p>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              [
                'group flex items-center gap-3 rounded-md px-3 py-2.5 text-base transition-colors duration-200',
                isActive
                  ? 'bg-white/20 font-semibold text-white shadow-sm'
                  : 'text-white/85 hover:bg-white/12 hover:text-white',
              ].join(' ')
            }
          >
            <Icon size={18} strokeWidth={1.85} className="shrink-0 opacity-95" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/15 px-5 py-4">
        <p className="text-xs leading-relaxed text-white/70">
          Yapay zekâ önerir, insan onaylar,
          <br />
          sistem her değişikliği kaydeder.
        </p>
      </div>
    </aside>
  )
}
