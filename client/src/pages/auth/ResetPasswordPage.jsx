import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { TrendingUp, Eye, EyeOff, CheckCircle, ArrowLeft } from 'lucide-react'
import api from '../../lib/api'
import { toast } from 'sonner'

export default function ResetPasswordPage() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (password.length < 8) return toast.error('A senha deve ter pelo menos 8 caracteres')
    if (password !== confirm) return toast.error('As senhas não coincidem')

    setLoading(true)
    try {
      await api.post('/auth/reset-password', { token, password })
      setDone(true)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao redefinir senha')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
        <div className="text-center max-w-sm animate-fade-in">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={32} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <h2 className="text-xl font-extrabold text-[var(--foreground)]">Senha redefinida</h2>
          <p className="text-sm text-[var(--muted-foreground)] mt-2">Sua nova senha foi salva. Faça login para continuar.</p>
          <button onClick={() => navigate('/login')} className="btn-primary mt-6 w-full">Ir para o login</button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl stat-gradient-purple mb-4 shadow-xl shadow-purple-500/20">
            <TrendingUp className="text-white" size={24} />
          </div>
        </div>

        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 shadow-sm">
          <h2 className="text-lg font-extrabold mb-2 text-[var(--foreground)] tracking-tight">Nova senha</h2>
          <p className="text-sm text-[var(--muted-foreground)] mb-5">Digite sua nova senha abaixo.</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="input-modern pr-10"
                placeholder="Nova senha (mín. 8 caracteres)"
                autoComplete="new-password"
              />
              <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]">
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <input
              type={showPass ? 'text' : 'password'}
              required
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              className="input-modern"
              placeholder="Confirmar nova senha"
              autoComplete="new-password"
            />
            <button type="submit" disabled={loading || !token} className="btn-primary w-full">
              {loading ? 'Salvando...' : 'Redefinir senha'}
            </button>
          </form>
        </div>
        <p className="text-center text-sm text-[var(--muted-foreground)] mt-6">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-[var(--primary)] font-semibold hover:underline">
            <ArrowLeft size={14} /> Voltar ao login
          </Link>
        </p>
      </div>
    </div>
  )
}
