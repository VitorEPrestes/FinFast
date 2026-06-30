import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, Mail, ArrowLeft } from 'lucide-react'
import api from '../../lib/api'
import { toast } from 'sonner'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
    } catch {
      toast.error('Erro ao enviar e-mail')
    } finally {
      setLoading(false)
    }
  }

  if (sent) return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="text-center max-w-sm animate-fade-in">
        <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Mail size={28} className="text-emerald-600 dark:text-emerald-400" />
        </div>
        <h2 className="text-xl font-extrabold text-[var(--foreground)] tracking-tight">E-mail enviado</h2>
        <p className="text-[var(--muted-foreground)] mt-2 text-sm">Se o e-mail existir, você receberá um link de recuperação em breve.</p>
        <Link to="/login" className="mt-5 inline-flex items-center gap-2 text-sm text-[var(--primary)] font-semibold hover:underline">
          <ArrowLeft size={14} /> Voltar para o login
        </Link>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl stat-gradient-purple mb-4 shadow-xl shadow-purple-500/20">
            <TrendingUp className="text-white" size={24} />
          </div>
        </div>

        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 shadow-sm">
          <h2 className="text-lg font-extrabold mb-2 text-[var(--foreground)] tracking-tight">Esqueceu sua senha?</h2>
          <p className="text-sm text-[var(--muted-foreground)] mb-5">Digite seu e-mail e enviaremos um link de recuperação.</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="input-modern"
              placeholder="seu@email.com"
              autoComplete="email"
            />
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Enviando...' : 'Enviar link'}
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
