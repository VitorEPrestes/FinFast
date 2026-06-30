import { Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'
import ErrorBoundary from '../ErrorBoundary'
import { useUiStore } from '../../store/uiStore'
import { useAuthStore } from '../../store/authStore'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

const PAGE_META = {
  '/':              { title: 'Dashboard', subtitle: () => null, greeting: true },
  '/transacoes':    { title: 'Transações', subtitle: () => 'Gerencie suas receitas e despesas' },
  '/cartoes':       { title: 'Cartões', subtitle: () => 'Controle suas faturas e limites' },
  '/parcelas':      { title: 'Parcelas', subtitle: () => 'Acompanhe seus parcelamentos' },
  '/orcamentos':    { title: 'Orçamentos', subtitle: () => 'Defina limites por categoria' },
  '/metas':         { title: 'Metas', subtitle: () => 'Acompanhe seus objetivos financeiros' },
  '/recorrentes':   { title: 'Recorrentes', subtitle: () => 'Transações automáticas periódicas' },
  '/relatorios':    { title: 'Relatórios', subtitle: () => 'Análise detalhada das suas finanças' },
  '/configuracoes': { title: 'Configurações', subtitle: () => 'Personalize sua experiência' },
}

export default function AppLayout() {
  const { pathname } = useLocation()
  const setMobileSidebarOpen = useUiStore(s => s.setMobileSidebarOpen)
  const user = useAuthStore(s => s.user)
  const meta = PAGE_META[pathname] || { title: 'FinFast' }
  const firstName = user?.name?.split(' ')[0] || ''

  const subtitle = meta.greeting && firstName
    ? `${getGreeting()}, ${firstName}`
    : meta.subtitle?.()

  useEffect(() => {
    setMobileSidebarOpen(false)
  }, [pathname, setMobileSidebarOpen])

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--background)]">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <Header title={meta.title} subtitle={subtitle} />
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-6 max-w-[1400px] mx-auto page-enter">
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  )
}
