import { lazy, Suspense, useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import axios from 'axios'
import { useAuthStore } from './store/authStore'

import AppLayout from './components/layout/AppLayout'

const LoginPage = lazy(() => import('./pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const TransacoesPage = lazy(() => import('./pages/TransacoesPage'))
const CartoesPage = lazy(() => import('./pages/CartoesPage'))
const ParcelasPage = lazy(() => import('./pages/ParcelasPage'))
const OrcamentosPage = lazy(() => import('./pages/OrcamentosPage'))
const MetasPage = lazy(() => import('./pages/MetasPage'))
const RecorrentesPage = lazy(() => import('./pages/RecorrentesPage'))
const RelatoriosPage = lazy(() => import('./pages/RelatoriosPage'))
const ConfiguracoesPage = lazy(() => import('./pages/ConfiguracoesPage'))
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))
const CaixinhasPage = lazy(() => import('./pages/CaixinhasPage'))
const InvestimentosPage = lazy(() => import('./pages/InvestimentosPage'))
const EmprestimosPage = lazy(() => import('./pages/EmprestimosPage'))
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'))
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'))

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

function RequireAuth({ children }) {
  const token = useAuthStore(s => s.accessToken)
  const user = useAuthStore(s => s.user)
  if (!token) return <Navigate to="/login" replace />
  if (user && user.onboardingCompleted === false) return <Navigate to="/onboarding" replace />
  return children
}

function GuestOnly({ children }) {
  const token = useAuthStore(s => s.accessToken)
  if (token) return <Navigate to="/" replace />
  return children
}

function RequireOnboarding({ children }) {
  const token = useAuthStore(s => s.accessToken)
  if (!token) return <Navigate to="/login" replace />
  return children
}

function AuthProvider({ children }) {
  const [checking, setChecking] = useState(true)
  const setAuth = useAuthStore(s => s.setAuth)

  useEffect(() => {
    axios.post('/api/auth/refresh', {}, { withCredentials: true })
      .then(({ data }) => setAuth(data.accessToken, data.user))
      .catch(() => {})
      .finally(() => setChecking(false))
  }, [])

  if (checking) return <PageFallback />
  return children
}

function PageFallback() {
  return (
    <div className="min-h-screen bg-[var(--background)] p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="skeleton h-10 w-48 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}
        </div>
        <div className="skeleton h-72 rounded-xl" />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            {/* Auth routes */}
            <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
            <Route path="/registrar" element={<GuestOnly><RegisterPage /></GuestOnly>} />
            <Route path="/esqueci-senha" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
            <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
            <Route path="/reset-password/:token" element={<GuestOnly><ResetPasswordPage /></GuestOnly>} />

            {/* Onboarding */}
            <Route path="/onboarding" element={<RequireOnboarding><OnboardingPage /></RequireOnboarding>} />

            {/* Protected app routes */}
            <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
              <Route index element={<DashboardPage />} />
              <Route path="transacoes" element={<TransacoesPage />} />
              <Route path="cartoes" element={<CartoesPage />} />
              <Route path="parcelas" element={<ParcelasPage />} />
              <Route path="orcamentos" element={<OrcamentosPage />} />
              <Route path="metas" element={<MetasPage />} />
              <Route path="caixinhas" element={<CaixinhasPage />} />
              <Route path="investimentos" element={<InvestimentosPage />} />
              <Route path="emprestimos" element={<EmprestimosPage />} />
              <Route path="recorrentes" element={<RecorrentesPage />} />
              <Route path="relatorios" element={<RelatoriosPage />} />
              <Route path="configuracoes" element={<ConfiguracoesPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </AuthProvider>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  )
}
