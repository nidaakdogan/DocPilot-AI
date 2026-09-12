import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { AppLayout } from './components/layout/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { AssistantPage } from './pages/AssistantPage'
import { AnalysisPage } from './pages/AnalysisPage'
import { TemplatePage } from './pages/TemplatePage'
import { BulkUpdatePage } from './pages/BulkUpdatePage'
import { ImpactPage } from './pages/ImpactPage'
import { ApprovalPage } from './pages/ApprovalPage'
import { AlertsPage } from './pages/AlertsPage'
import { HistoryPage } from './pages/HistoryPage'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="dokumanlar" element={<DocumentsPage />} />
            <Route path="asistan" element={<AssistantPage />} />
            <Route path="analiz" element={<AnalysisPage />} />
            <Route path="sablon" element={<TemplatePage />} />
            <Route path="toplu-guncelleme" element={<BulkUpdatePage />} />
            <Route path="etki-analizi" element={<ImpactPage />} />
            <Route path="onay" element={<ApprovalPage />} />
            <Route path="uyarilar" element={<AlertsPage />} />
            <Route path="gecmis" element={<HistoryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  )
}
