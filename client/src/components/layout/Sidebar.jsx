import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, ArrowDownUp, CreditCard, Wallet, Target,
  Repeat, BarChart2, Settings, LogOut, ChevronLeft, TrendingUp, X,
  PieChart, CalendarClock, PiggyBank, BarChart3, Landmark,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useUiStore } from '../../store/uiStore'
import api from '../../lib/api'
import { cn } from '../../lib/utils'

const NAV_SECTIONS = [
  {
    label: 'Principal',
    items: [
      { to: '/',             icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/transacoes',   icon: ArrowDownUp,     label: 'Transações' },
    ],
  },
  {
    label: 'Financeiro',
    items: [
      { to: '/cartoes',      icon: CreditCard,      label: 'Cartões' },
      { to: '/parcelas',     icon: CalendarClock,    label: 'Parcelas' },
      { to: '/emprestimos',  icon: Landmark,         label: 'Empréstimos' },
      { to: '/orcamentos',   icon: Wallet,           label: 'Orçamentos' },
      { to: '/metas',        icon: Target,           label: 'Metas' },
      { to: '/caixinhas',    icon: PiggyBank,        label: 'Caixinhas' },
      { to: '/investimentos',icon: BarChart3,        label: 'Investimentos' },
      { to: '/recorrentes',  icon: Repeat,           label: 'Recorrentes' },
    ],
  },
  {
    label: 'Análise',
    items: [
      { to: '/relatorios',   icon: PieChart,         label: 'Relatórios' },
      { to: '/configuracoes',icon: Settings,         label: 'Configurações' },
    ],
  },
]

export default function Sidebar() {
  const { sidebarOpen, toggleSidebar, mobileSidebarOpen, setMobileSidebarOpen } = useUiStore()
  const clearAuth = useAuthStore(s => s.clearAuth)
  const expanded = sidebarOpen || mobileSidebarOpen

  async function handleLogout() {
    await api.post('/auth/logout').catch(() => {})
    clearAuth()
  }

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 stat-gradient-purple shadow-lg shadow-purple-500/20">
            <TrendingUp size={18} className="text-white" />
          </div>
          {expanded && (
            <div>
              <span className="font-extrabold text-white text-lg tracking-tight">FinFast</span>
              <span className="block text-[10px] text-purple-300/70 -mt-0.5 font-medium">Controle financeiro</span>
            </div>
          )}
        </div>
        <button
          onClick={toggleSidebar}
          aria-label={sidebarOpen ? 'Recolher menu' : 'Expandir menu'}
          title={sidebarOpen ? 'Recolher menu' : 'Expandir menu'}
          className="hidden lg:flex w-7 h-7 items-center justify-center rounded-lg hover:bg-white/10 text-purple-300/60 transition-colors"
        >
          <ChevronLeft size={16} className={cn('transition-transform duration-300', !sidebarOpen && 'rotate-180')} />
        </button>
        <button
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Fechar menu"
          title="Fechar menu"
          className="lg:hidden flex w-7 h-7 items-center justify-center rounded-lg hover:bg-white/10 text-purple-300/60 transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-2 px-2 overflow-y-auto space-y-4">
        {NAV_SECTIONS.map(section => (
          <div key={section.label}>
            {expanded && (
              <span className="block px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-purple-300/40">
                {section.label}
              </span>
            )}
            <div className="space-y-0.5">
              {section.items.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  title={!expanded ? label : undefined}
                  className={({ isActive }) => cn(
                    'group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200',
                    isActive
                      ? 'bg-white/15 text-white sidebar-active-glow backdrop-blur-sm'
                      : 'text-purple-200/60 hover:bg-white/8 hover:text-white'
                  )}
                >
                  <Icon size={18} className="shrink-0" />
                  {expanded && <span>{label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Logout */}
      <div className="p-2 mx-2 mb-2">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-[13px] text-purple-200/50 hover:bg-red-500/15 hover:text-red-300 transition-all duration-200"
        >
          <LogOut size={18} className="shrink-0" />
          {expanded && <span>Sair</span>}
        </button>
      </div>
    </>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col h-screen shrink-0 transition-all duration-300 ease-out',
          sidebarOpen ? 'w-56' : 'w-[68px]'
        )}
        style={{ background: 'var(--sidebar-bg)' }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 modal-backdrop"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside
            className="absolute left-0 top-0 h-full w-64 flex flex-col animate-slide-in-left shadow-2xl"
            style={{ background: 'var(--sidebar-bg)' }}
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  )
}
