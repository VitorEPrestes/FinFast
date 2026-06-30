import { Bell, Sun, Moon, Monitor, Menu, LogOut, Settings, ChevronDown } from 'lucide-react'
import { useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useUiStore } from '../../store/uiStore'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { getInitials, relativeTime } from '../../lib/utils'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

const NOTIF_ROUTES = {
  BUDGET_ALERT: '/orcamentos',
  GOAL_REACHED: '/metas',
  RECURRING_CREATED: '/recorrentes',
  INSTALLMENT_DUE: '/parcelas',
  FUTURE_EXPENSE_REMINDER: '/transacoes',
}

export default function Header({ title, subtitle }) {
  const user = useAuthStore(s => s.user)
  const clearAuth = useAuthStore(s => s.clearAuth)
  const { theme, setTheme, setMobileSidebarOpen } = useUiStore()
  const navigate = useNavigate()
  const [showNotifs, setShowNotifs] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const notifRef = useRef(null)
  const userMenuRef = useRef(null)

  const { data: notifData, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications').then(r => r.data),
    refetchInterval: 60_000,
  })

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else if (theme === 'light') root.classList.remove('dark')
    else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      prefersDark ? root.classList.add('dark') : root.classList.remove('dark')
    }
  }, [theme])

  const closeNotifs = useCallback(() => setShowNotifs(false), [])
  const closeUserMenu = useCallback(() => setShowUserMenu(false), [])

  useEffect(() => {
    if (!showNotifs && !showUserMenu) return
    function handleClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) closeNotifs()
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) closeUserMenu()
    }
    function handleEsc(e) {
      if (e.key === 'Escape') { closeNotifs(); closeUserMenu() }
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [showNotifs, showUserMenu, closeNotifs, closeUserMenu])

  const THEMES = [
    { value: 'light', icon: Sun, label: 'Claro' },
    { value: 'dark', icon: Moon, label: 'Escuro' },
    { value: 'system', icon: Monitor, label: 'Sistema' },
  ]

  const unread = notifData?.unreadCount ?? 0
  const notifications = notifData?.notifications ?? []

  async function handleNotifClick(n) {
    await api.patch(`/notifications/${n.id}/read`)
    refetch()
    setShowNotifs(false)
    const route = NOTIF_ROUTES[n.type]
    if (route) navigate(route)
  }

  async function handleLogout() {
    await api.post('/auth/logout').catch(() => {})
    clearAuth()
  }

  const firstName = user?.name?.split(' ')[0] || ''

  return (
    <header className="flex items-center justify-between px-4 md:px-6 h-16 border-b border-[var(--border)] bg-[var(--card)]/80 backdrop-blur-lg sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="lg:hidden p-2 -ml-1 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
          aria-label="Abrir menu"
        >
          <Menu size={20} />
        </button>

        <div>
          <h1 className="text-lg font-bold text-[var(--foreground)] leading-tight tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 md:gap-2">
        {/* Theme switcher */}
        <div className="hidden sm:flex bg-[var(--muted)] rounded-xl p-1 gap-0.5">
          {THEMES.map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              onClick={() => setTheme(value)}
              aria-label={`Tema ${label}`}
              title={label}
              className={`p-1.5 rounded-lg transition-all duration-200 ${theme === value ? 'bg-[var(--card)] shadow-sm text-[var(--primary)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
            >
              <Icon size={14} />
            </button>
          ))}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="relative p-2 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
            aria-label="Notificações"
          >
            <Bell size={18} />
            {unread > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-[var(--card)] animate-pulse-soft" />
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 top-12 w-80 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl shadow-black/8 z-50 max-h-96 overflow-y-auto animate-scale-in">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
                <span className="font-bold text-sm">Notificações</span>
                {unread > 0 && (
                  <button
                    onClick={async () => { await api.patch('/notifications/read-all'); refetch() }}
                    className="text-xs text-[var(--primary)] hover:underline font-medium"
                  >
                    Marcar todas como lidas
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div className="py-10 text-center">
                  <Bell size={24} className="mx-auto text-[var(--muted-foreground)] opacity-30 mb-2" />
                  <p className="text-sm text-[var(--muted-foreground)]">Nenhuma notificação</p>
                </div>
              ) : notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => handleNotifClick(n)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => e.key === 'Enter' && handleNotifClick(n)}
                  className={`px-4 py-3 border-b border-[var(--border)] cursor-pointer hover:bg-[var(--muted)] transition-colors ${!n.isRead ? 'bg-purple-50 dark:bg-purple-950/20' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium leading-tight">{n.title}</p>
                    {NOTIF_ROUTES[n.type] && (
                      <span className="text-[10px] text-[var(--primary)] shrink-0 mt-0.5 font-semibold">Ver →</span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{n.message}</p>
                  <p className="text-xs text-[var(--muted-foreground)] mt-1 opacity-60">{relativeTime(n.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Avatar + user menu */}
        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-1.5 rounded-xl hover:bg-[var(--muted)] p-1 transition-colors"
            aria-label="Menu do usuário"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-500 text-white flex items-center justify-center text-xs font-bold shadow-md shadow-purple-500/20">
              {getInitials(user?.name)}
            </div>
            <ChevronDown size={14} className={`text-[var(--muted-foreground)] transition-transform duration-200 hidden sm:block ${showUserMenu ? 'rotate-180' : ''}`} />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 top-12 w-56 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl shadow-black/8 z-50 py-1.5 animate-scale-in">
              <div className="px-4 py-3 border-b border-[var(--border)]">
                <p className="text-sm font-bold text-[var(--foreground)] truncate">{user?.name}</p>
                <p className="text-xs text-[var(--muted-foreground)] truncate">{user?.email}</p>
              </div>
              <div className="p-1.5">
                <button
                  onClick={() => { setShowUserMenu(false); navigate('/configuracoes') }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
                >
                  <Settings size={15} className="text-[var(--muted-foreground)]" /> Configurações
                </button>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                >
                  <LogOut size={15} /> Sair
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
