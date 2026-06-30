import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TrendingUp, Eye, EyeOff, ArrowRight, BarChart2, Shield, Zap } from 'lucide-react'
import api from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { toast } from 'sonner'

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const setAuth = useAuthStore(s => s.setAuth)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', form)
      setAuth(data.accessToken, data.user)
      navigate('/')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao entrar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel - branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden" style={{ background: 'var(--sidebar-bg)' }}>
        <div className="absolute inset-0 bg-gradient-to-br from-purple-600/20 to-cyan-500/10" />
        <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 25% 25%, rgba(124, 58, 237, 0.15) 0%, transparent 50%), radial-gradient(circle at 75% 75%, rgba(6, 182, 212, 0.1) 0%, transparent 50%)' }} />

        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl stat-gradient-purple flex items-center justify-center shadow-lg shadow-purple-500/30">
              <TrendingUp size={22} className="text-white" />
            </div>
            <span className="text-2xl font-extrabold text-white tracking-tight">FinFast</span>
          </div>

          <div className="max-w-md">
            <h2 className="text-4xl font-extrabold text-white leading-tight tracking-tight mb-6">
              Controle total das suas finanças
            </h2>
            <p className="text-lg text-purple-200/70 mb-10 leading-relaxed">
              Gerencie receitas, despesas, parcelas e metas. Simule gastos futuros e tome decisões inteligentes.
            </p>

            <div className="space-y-4">
              {[
                { icon: BarChart2, text: 'Relatórios e gráficos detalhados' },
                { icon: Shield, text: 'Orçamentos com alertas automáticos' },
                { icon: Zap, text: 'Simulador de gastos futuros' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <Icon size={16} className="text-purple-300" />
                  </div>
                  <span className="text-sm text-purple-200/80">{text}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-purple-300/30">FinFast — Controle financeiro inteligente</p>
        </div>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex items-center justify-center bg-[var(--background)] px-6">
        <div className="w-full max-w-sm animate-fade-in">
          {/* Mobile logo */}
          <div className="text-center mb-8 lg:hidden">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl stat-gradient-purple mb-4 shadow-xl shadow-purple-500/20">
              <TrendingUp className="text-white" size={24} />
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--foreground)] tracking-tight">FinFast</h1>
            <p className="text-[var(--muted-foreground)] text-sm mt-1">Controle financeiro inteligente</p>
          </div>

          <div className="hidden lg:block mb-8">
            <h2 className="text-2xl font-extrabold text-[var(--foreground)] tracking-tight">Bem-vindo de volta</h2>
            <p className="text-[var(--muted-foreground)] text-sm mt-1">Entre na sua conta para continuar</p>
          </div>

          <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[var(--foreground)] mb-1.5">E-mail</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  className="input-modern"
                  placeholder="seu@email.com"
                  autoComplete="email"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-sm font-semibold text-[var(--foreground)]">Senha</label>
                  <Link to="/esqueci-senha" className="text-xs text-[var(--primary)] hover:underline font-medium">Esqueceu?</Link>
                </div>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={form.password}
                    onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                    className="input-modern pr-10"
                    placeholder="Sua senha"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                    tabIndex={-1}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full"
              >
                {loading ? 'Entrando...' : (
                  <>Entrar <ArrowRight size={16} /></>
                )}
              </button>
            </form>
          </div>

          <p className="text-center text-sm text-[var(--muted-foreground)] mt-6">
            Não tem conta?{' '}
            <Link to="/registrar" className="text-[var(--primary)] font-semibold hover:underline">Criar conta</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
