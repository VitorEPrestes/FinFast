import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle, Wallet, ArrowRight, Sparkles } from 'lucide-react'
import api from '../lib/api'
import { useCreateAccount } from '../hooks/useAccounts'
import { useAuthStore } from '../store/authStore'

const ACCOUNT_TYPES = [
  { value: 'CHECKING', label: 'Conta Corrente' },
  { value: 'SAVINGS', label: 'Poupança' },
  { value: 'CASH', label: 'Dinheiro em mãos' },
  { value: 'INVESTMENT', label: 'Investimento' },
  { value: 'CREDIT_CARD', label: 'Cartão de crédito' },
]

export default function OnboardingPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore(s => s.setAuth)
  const accessToken = useAuthStore(s => s.accessToken)
  const user = useAuthStore(s => s.user)
  const createAccount = useCreateAccount()

  const [step, setStep] = useState(1)
  const [form, setForm] = useState({ name: '', type: 'CHECKING', initialBalance: '' })
  const [skipped, setSkipped] = useState(false)

  async function finishOnboarding() {
    try {
      await api.post('/users/me/onboarding-complete')
      setAuth(accessToken, { ...user, onboardingCompleted: true })
      navigate('/', { replace: true })
    } catch {
      navigate('/', { replace: true })
    }
  }

  async function createAccountAndNext(e) {
    e.preventDefault()
    try {
      await createAccount.mutateAsync({
        name: form.name,
        type: form.type,
        initialBalance: parseFloat(form.initialBalance) || 0,
        currency: 'BRL',
      })
      setStep(3)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao criar conta')
    }
  }

  async function handleSkip() {
    setSkipped(true)
    await finishOnboarding()
  }

  const inputCls = "w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-colors"

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map(s => (
            <div key={s} className={`h-2 rounded-full transition-all duration-300 ${s === step ? 'w-8 bg-[var(--primary)]' : s < step ? 'w-2 bg-[var(--primary)]/50' : 'w-2 bg-[var(--muted)]'}`} />
          ))}
        </div>

        {/* Step 1: Welcome */}
        {step === 1 && (
          <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-8 text-center shadow-xl animate-slide-up">
            <div className="w-16 h-16 rounded-2xl bg-[var(--primary)]/10 flex items-center justify-center mx-auto mb-5">
              <Sparkles size={32} className="text-[var(--primary)]" />
            </div>
            <h1 className="text-2xl font-bold text-[var(--foreground)] mb-2">
              Bem-vindo, {user?.name?.split(' ')[0]}!
            </h1>
            <p className="text-[var(--muted-foreground)] mb-8">
              Vamos configurar sua conta em menos de 1 minuto. Primeiro, crie uma carteira ou conta bancária.
            </p>
            <div className="space-y-3">
              <button
                onClick={() => setStep(2)}
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity"
              >
                Vamos lá <ArrowRight size={16} />
              </button>
              <button
                onClick={handleSkip}
                className="w-full py-3 rounded-xl text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
              >
                Pular por agora
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Create account */}
        {step === 2 && (
          <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-8 shadow-xl animate-slide-up">
            <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950 flex items-center justify-center mb-5">
              <Wallet size={24} className="text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-[var(--foreground)] mb-1">Adicione sua primeira conta</h2>
            <p className="text-sm text-[var(--muted-foreground)] mb-6">
              Pode ser sua conta corrente, poupança ou carteira de dinheiro.
            </p>
            <form onSubmit={createAccountAndNext} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Nome da conta</label>
                <input
                  required
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  className={inputCls}
                  placeholder="Ex: Nubank, Carteira, Bradesco"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Tipo</label>
                <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className={inputCls}>
                  {ACCOUNT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Saldo atual (R$)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={form.initialBalance}
                  onChange={e => setForm(p => ({ ...p, initialBalance: e.target.value }))}
                  className={inputCls}
                  placeholder="0,00"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={createAccount.isPending}
                  className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
                >
                  {createAccount.isPending ? 'Criando...' : 'Criar conta'}
                </button>
              </div>
              <button
                type="button"
                onClick={handleSkip}
                className="w-full text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
              >
                Pular esta etapa
              </button>
            </form>
          </div>
        )}

        {/* Step 3: Done */}
        {step === 3 && (
          <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-8 text-center shadow-xl animate-slide-up">
            <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-950 flex items-center justify-center mx-auto mb-5">
              <CheckCircle size={32} className="text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-[var(--foreground)] mb-2">Tudo pronto!</h2>
            <p className="text-[var(--muted-foreground)] mb-8">
              {skipped
                ? 'Você pode criar contas e categorias a qualquer momento nas configurações.'
                : 'Sua conta foi criada. Agora você pode registrar transações e acompanhar suas finanças.'}
            </p>
            <button
              onClick={finishOnboarding}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity"
            >
              Ir para o Dashboard <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
