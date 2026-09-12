import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

const titles: Record<string, { title: string; subtitle?: string }> = {
  '/': {
    title: 'Dashboard',
    subtitle: 'Operasyon özeti',
  },
  '/dokumanlar': {
    title: 'Doküman Havuzu',
    subtitle: 'Seed edilen QMS dokümanları — LocalDocumentProvider',
  },
  '/asistan': {
    title: 'AI Süreç Asistanı',
    subtitle: 'Kaynak gösteren soru-cevap',
  },
  '/analiz': {
    title: 'Doküman Analizi',
    subtitle: 'Çelişki, tutarsızlık ve yapı incelemesi',
  },
  '/sablon': {
    title: 'Şablon Kontrolü',
    subtitle: 'Biçim, eksik alan ve imza uygunluğu',
  },
  '/toplu-guncelleme': {
    title: 'Toplu Güncelleme',
    subtitle: 'Doğal dil ile kontrollü değişiklik önerileri',
  },
  '/etki-analizi': {
    title: 'Etki Analizi',
    subtitle: 'Revizyonun ilişkili dokümanlara etkisi',
  },
  '/onay': {
    title: 'Onay Merkezi',
    subtitle: 'İnsan onayı olmadan hiçbir dosya değişmez',
  },
  '/uyarilar': {
    title: 'Uyarılar',
    subtitle: 'Referans, biçim ve süre uyarıları',
  },
  '/gecmis': {
    title: 'İşlem Geçmişi',
    subtitle: 'Audit log ve revizyon kayıtları',
  },
}

export function AppLayout() {
  const { pathname } = useLocation()
  const meta = titles[pathname] ?? { title: 'DocPilot AI' }

  return (
    <div className="flex h-full min-h-screen bg-surface">
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.35]"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 80% 50% at 100% -10%, #d4e8e4 0%, transparent 55%),
            radial-gradient(ellipse 60% 40% at -5% 80%, #e8d48a33 0%, transparent 45%),
            linear-gradient(180deg, #f7faf9 0%, #eef5f3 100%)
          `,
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%230f4c45' fill-opacity='1'%3E%3Cpath d='M0 0h1v40H0V0zm39 0h1v40h-1V0z'/%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <TopBar title={meta.title} subtitle={meta.subtitle} />
        <main className="flex-1 overflow-y-auto px-8 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
