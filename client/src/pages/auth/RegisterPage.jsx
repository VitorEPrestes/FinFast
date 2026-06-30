import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TrendingUp, Eye, EyeOff, ArrowRight } from 'lucide-react'
import api from '../../lib/api'
import { toast } from 'sonner'

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/auth/register', form)
      toast.success('Conta criada! Faça login para continuar.')
      navigate('/login')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao criar conta')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl stat-gradient-purple mb-4 shadow-xl shadow-purple-500/20">
            <TrendingUp className="text-white" size={24} />
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--foreground)] tracking-tight">Criar conta</h1>
          <p className="text-[var(--muted-foreground)] text-sm mt-1">Comece a controlar suas finanças</p>
        </div>

        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[var(--foreground)] mb-1.5">Nome</label>
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                className="input-modern"
                placeholder="Seu nome"
                autoComplete="name"
              />
            </div>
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
              <label className="block text-sm font-semibold text-[var(--foreground)] mb-1.5">Senha</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  className="input-modern pr-10"
                  placeholder="Mínimo 8 caracteres"
                  autoComplete="new-password"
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
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Criando conta...' : <><span>Criar conta</span> <ArrowRight size={16} /></>}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-[var(--muted-foreground)] mt-6">
          Já tem conta?{' '}
          <Link to="/login" className="text-[var(--primary)] font-semibold hover:underline">Entrar</Link>
        </p>
      </div>
    </div>
  )
}
