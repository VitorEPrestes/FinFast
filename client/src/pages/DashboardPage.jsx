import { useState, useMemo, memo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  CreditCard, TrendingUp, TrendingDown, Wallet, PiggyBank, Plus,
  CalendarClock, ArrowRight, Calculator, ShieldCheck, AlertTriangle, Zap,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts'
import api from '../lib/api'
import { formatCurrency, toApiDateTime } from '../lib/utils'
import { useAuthStore } from '../store/authStore'
import CategoryExpensesBreakdown from '../components/CategoryExpensesBreakdown'

const StatCard = memo(function StatCard({ label, value, icon: Icon, gradient, sub, trend }) {
  return (
    <div className="relative overflow-hidden rounded-2xl p-5 text-white card-hover border border-white/10">
      <div className={`absolute inset-0 ${gradient}`} />
      <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-white/80 font-medium">{label}</span>
          <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
            <Icon size={20} />
          </div>
        </div>
        <p className="text-2xl font-extrabold tracking-tight">{value}</p>
        {sub && <p className="text-xs text-white/60 mt-1.5 font-medium">{sub}</p>}
        {trend !== undefined && (
          <div className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${trend >= 0 ? 'bg-white/20 text-white' : 'bg-white/20 text-white'}`}>
            {trend >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {trend >= 0 ? '+' : ''}{trend}% vs mês anterior
          </div>
        )}
      </div>
    </div>
  )
})

function SkeletonCard() {
  return <div className="skeleton h-32 rounded-2xl" />
}

function SkeletonChart() {
  return <div className="skeleton h-[300px] rounded-2xl" />
}

function FinancialHealthCard({ summary, netWorth, currency }) {
  const income = summary?.totalIncome ?? 0
  const expenses = summary?.totalExpenses ?? 0
  const savingsRate = income > 0 ? Math.round(((income - expenses) / income) * 100) : 0
  const score = Math.max(0, Math.min(100,
    (savingsRate > 0 ? 30 : 0) +
    (savingsRate >= 10 ? 15 : 0) +
    (savingsRate >= 20 ? 15 : 0) +
    (expenses <= income ? 20 : 0) +
    ((netWorth?.netWorth ?? 0) > 0 ? 20 : 0)
  ))

  const getScoreColor = (s) => {
    if (s >= 70) return 'text-emerald-500'
    if (s >= 40) return 'text-amber-500'
    return 'text-red-500'
  }

  const getScoreLabel = (s) => {
    if (s >= 80) return 'Excelente'
    if (s >= 60) return 'Bom'
    if (s >= 40) return 'Regular'
    return 'Atenção'
  }

  const getScoreIcon = (s) => {
    if (s >= 60) return ShieldCheck
    if (s >= 40) return Zap
    return AlertTriangle
  }

  const ScoreIcon = getScoreIcon(score)

  return (
    <div className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5">
      <div className="flex items-center gap-2 mb-4">
        <ScoreIcon size={16} className={getScoreColor(score)} />
        <h3 className="text-sm font-bold text-[var(--foreground)]">Saúde Financeira</h3>
      </div>

      <div className="flex items-center gap-5">
        <div className="relative w-20 h-20 shrink-0">
          <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--muted)" strokeWidth="3" />
            <circle
              cx="18" cy="18" r="15.9" fill="none"
              stroke={score >= 60 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444'}
              strokeWidth="3"
              strokeDasharray={`${score} ${100 - score}`}
              strokeLinecap="round"
              className="transition-all duration-1000"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-lg font-extrabold ${getScoreColor(score)}`}>{score}</span>
          </div>
        </div>

        <div className="flex-1 space-y-2">
          <p className={`text-sm font-bold ${getScoreColor(score)}`}>{getScoreLabel(score)}</p>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--muted-foreground)]">Taxa de economia</span>
              <span className={`font-semibold ${savingsRate >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>{savingsRate}%</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[var(--muted-foreground)]">Saldo do mês</span>
              <span className={`font-semibold ${income - expenses >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                {formatCurrency(income - expenses, currency)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ExpenseSimulator({ currency }) {
  const [amount, setAmount] = useState('')
  const [months, setMonths] = useState(1)
  const [description, setDescription] = useState('')

  const monthly = amount ? parseFloat(amount) / months : 0
  const totalImpact = amount ? parseFloat(amount) : 0

  return (
    <div className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5">
      <div className="flex items-center gap-2 mb-4">
        <Calculator size={16} className="text-[var(--primary)]" />
        <h3 className="text-sm font-bold text-[var(--foreground)]">Simulador de Gastos</h3>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">O que pretende comprar?</label>
          <input
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Ex: Notebook, iPhone, Viagem..."
            className="input-modern"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Valor total</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="0,00"
              className="input-modern"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Parcelas</label>
            <select
              value={months}
              onChange={e => setMonths(Number(e.target.value))}
              className="input-modern"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24, 36, 48].map(n => (
                <option key={n} value={n}>{n}x</option>
              ))}
            </select>
          </div>
        </div>

        {amount && parseFloat(amount) > 0 && (
          <div className="rounded-xl bg-[var(--muted)] p-4 space-y-2 animate-fade-in">
            <div className="flex justify-between text-sm">
              <span className="text-[var(--muted-foreground)]">Parcela mensal</span>
              <span className="font-bold text-[var(--foreground)]">{formatCurrency(monthly, currency)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--muted-foreground)]">Impacto total</span>
              <span className="font-bold text-red-500">{formatCurrency(totalImpact, currency)}</span>
            </div>
            {months > 1 && (
              <div className="flex justify-between text-sm">
                <span className="text-[var(--muted-foreground)]">Último pagamento em</span>
                <span className="font-medium text-[var(--foreground)]">
                  {new Date(new Date().setMonth(new Date().getMonth() + months)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                </span>
              </div>
            )}
            <div className="pt-2 mt-2 border-t border-[var(--border)]">
              <p className="text-xs text-[var(--muted-foreground)]">
                {months === 1 ? 'Pagamento à vista' : `${months} parcelas de ${formatCurrency(monthly, currency)} por mês`}
                {description && ` para ${description}`}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const user = useAuthStore(s => s.user)
  const navigate = useNavigate()

  const nextMonths = useMemo(() => {
    const now = new Date()
    return [1, 2, 3].map(offset => {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1)
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0)
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const ld = String(last.getDate()).padStart(2, '0')
      return {
        label: d.toLocaleDateString('pt-BR', { month: 'long' }),
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        startDate: `${d.getFullYear()}-${mm}-01T00:00:00.000Z`,
        endDate: `${d.getFullYear()}-${mm}-${ld}T23:59:59.999Z`,
      }
    })
  }, [])

  const currentMonthRange = useMemo(() => {
    const now = new Date()
    const y = now.getFullYear()
    const m = now.getMonth() + 1
    const lastDay = new Date(y, m, 0).getDate()
    return {
      startDate: toApiDateTime(`${y}-${String(m).padStart(2, '0')}-01`),
      endDate: toApiDateTime(`${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`, true),
    }
  }, [])

  const results = useQueries({
    queries: [
      { queryKey: ['transactions-summary'], queryFn: () => api.get('/transactions/summary').then(r => r.data), staleTime: 30_000 },
      { queryKey: ['reports-cashflow'], queryFn: () => api.get('/reports/cashflow?months=6').then(r => r.data), staleTime: 60_000 },
      {
        queryKey: ['reports-categories', currentMonthRange.startDate],
        queryFn: () => api.get('/reports/categories', { params: { type: 'EXPENSE', ...currentMonthRange } }).then(r => r.data),
        staleTime: 60_000,
      },
      { queryKey: ['budgets-status'], queryFn: () => api.get('/budgets/status').then(r => r.data), staleTime: 60_000 },
      { queryKey: ['goals'], queryFn: () => api.get('/goals').then(r => r.data.goals ?? r.data), staleTime: 60_000 },
      { queryKey: ['reports-networth'], queryFn: () => api.get('/reports/net-worth').then(r => r.data), staleTime: 60_000 },
      { queryKey: ['credit-cards', 'due', 30], queryFn: () => api.get('/credit-cards/due?days=30').then(r => r.data), staleTime: 60_000 },
      ...nextMonths.map(m => ({
        queryKey: ['planned-transactions', m.year, m.month],
        queryFn: () => api.get('/transactions', {
          params: { isFuture: 'true', startDate: m.startDate, endDate: m.endDate, limit: 100 },
        }).then(r => r.data),
        staleTime: 60_000,
      })),
    ],
  })

  const [summary, cashflow, catBreakdown, budgets, goals, netWorth, dueStatements, ...plannedByMonth] = results.map(r => r.data)
  const loading = results.some(r => r.isLoading)
  const hasError = results.some(r => r.isError)

  const plannedMonths = nextMonths.map((m, i) => {
    const txs = plannedByMonth[i]?.transactions ?? []
    const total = txs.reduce((sum, tx) => sum + Number(tx.amount), 0)
    return { ...m, total, txs }
  }).filter(m => m.total > 0)

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2"><SkeletonChart /></div>
        <SkeletonChart />
      </div>
    </div>
  )

  if (hasError) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-[var(--muted-foreground)]">
      <AlertTriangle size={48} className="mb-4 text-red-400" />
      <p className="text-lg font-semibold text-[var(--foreground)]">Erro ao carregar dados</p>
      <p className="text-sm mt-1">Não foi possível carregar o dashboard. Tente recarregar a página.</p>
      <button onClick={() => window.location.reload()} className="btn-primary mt-4">Recarregar</button>
    </div>
  )

  const currency = user?.preferredCurrency || 'BRL'

  return (
    <div className="space-y-6">
      {/* Quick action */}
      <div className="flex justify-end">
        <button
          onClick={() => navigate('/transacoes', { state: { openNew: true } })}
          className="btn-primary"
        >
          <Plus size={16} /> Nova transação
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Receitas"
          value={formatCurrency(summary?.totalIncome ?? 0, currency)}
          icon={TrendingUp}
          gradient="stat-gradient-green"
          sub="Este mês"
        />
        <StatCard
          label="Despesas"
          value={formatCurrency(summary?.totalExpenses ?? 0, currency)}
          icon={TrendingDown}
          gradient="stat-gradient-red"
          sub="Este mês"
        />
        <StatCard
          label="Saldo"
          value={formatCurrency(summary?.balance ?? 0, currency)}
          icon={Wallet}
          gradient="stat-gradient-purple"
          sub="Resultado mensal"
        />
        <StatCard
          label="Patrimônio"
          value={formatCurrency(netWorth?.netWorth ?? 0, currency)}
          icon={PiggyBank}
          gradient="stat-gradient-amber"
          sub={netWorth?.creditCardDebt ? `Cartões: ${formatCurrency(netWorth.creditCardDebt, currency)}` : undefined}
        />
      </div>

      {/* Cashflow chart */}
      <div className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[var(--foreground)]">Receitas vs Despesas</h3>
            <span className="text-xs text-[var(--muted-foreground)]">Últimos 6 meses</span>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={cashflow ?? []} barSize={14} barGap={4}>
              <XAxis dataKey="month" tickFormatter={m => m.slice(5)} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(v, n) => [formatCurrency(v, currency), n === 'income' ? 'Receita' : 'Despesa']}
                contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--card)', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}
              />
              <Bar dataKey="income" fill="#10b981" radius={[6, 6, 0, 0]} name="income" />
              <Bar dataKey="expense" fill="#ef4444" radius={[6, 6, 0, 0]} name="expense" />
            </BarChart>
          </ResponsiveContainer>
      </div>

      {/* Despesas por categoria — lista completa */}
      <CategoryExpensesBreakdown
        data={catBreakdown ?? []}
        currency={currency}
        title="Despesas por categoria"
        subtitle="Este mês — todas as categorias"
        showViewAllLink
        viewAllTo="/relatorios"
        compact={false}
        emptyMessage="Nenhuma despesa este mês"
      />

      {/* Financial Health + Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FinancialHealthCard summary={summary} netWorth={netWorth} currency={currency} />
        <ExpenseSimulator currency={currency} />
      </div>

      {/* Cards row: Credit cards, Budgets, Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Credit card statements */}
        <div
          className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5 cursor-pointer group"
          onClick={() => navigate('/cartoes')}
          role="link"
          tabIndex={0}
          onKeyDown={e => e.key === 'Enter' && navigate('/cartoes')}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[var(--foreground)]">Faturas próximas</h3>
            <span className="text-xs text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity font-semibold flex items-center gap-1">
              Ver <ArrowRight size={12} />
            </span>
          </div>
          {(dueStatements ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center h-24 text-[var(--muted-foreground)]">
              <CreditCard size={28} className="opacity-20 mb-2" />
              <p className="text-sm">Nenhuma fatura pendente</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(dueStatements ?? []).slice(0, 5).map(statement => (
                <div key={statement.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--foreground)]">{statement.account?.name}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">Vence {new Date(statement.dueDate).toLocaleDateString('pt-BR')}</p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-red-500">{formatCurrency(Number(statement.balanceDue), currency)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Budget status */}
        <div
          className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5 cursor-pointer group"
          onClick={() => navigate('/orcamentos')}
          role="link"
          tabIndex={0}
          onKeyDown={e => e.key === 'Enter' && navigate('/orcamentos')}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[var(--foreground)]">Orçamentos do mês</h3>
            <span className="text-xs text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity font-semibold flex items-center gap-1">
              Ver <ArrowRight size={12} />
            </span>
          </div>
          {(budgets ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center h-24 text-[var(--muted-foreground)]">
              <Wallet size={28} className="opacity-20 mb-2" />
              <p className="text-sm">Nenhum orçamento definido</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(budgets ?? []).slice(0, 5).map(b => (
                <div key={b.id}>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="font-semibold text-[var(--foreground)]">{b.category.name}</span>
                    <span className={b.status === 'exceeded' ? 'text-red-500 font-bold' : b.status === 'warning' ? 'text-amber-500 font-bold' : 'text-[var(--muted-foreground)]'}>
                      {formatCurrency(b.spent, currency)} / {formatCurrency(Number(b.limitAmount), currency)}
                    </span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className={b.status === 'exceeded' ? 'bg-red-500' : b.status === 'warning' ? 'bg-amber-400' : 'bg-[var(--primary)]'}
                      style={{ width: `${Math.min(b.percentage, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Goals */}
        <div
          className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5 cursor-pointer group"
          onClick={() => navigate('/metas')}
          role="link"
          tabIndex={0}
          onKeyDown={e => e.key === 'Enter' && navigate('/metas')}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[var(--foreground)]">Metas financeiras</h3>
            <span className="text-xs text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity font-semibold flex items-center gap-1">
              Ver <ArrowRight size={12} />
            </span>
          </div>
          {(goals ?? []).filter(g => g.status === 'ACTIVE').length === 0 ? (
            <div className="flex flex-col items-center justify-center h-24 text-[var(--muted-foreground)]">
              <TrendingUp size={28} className="opacity-20 mb-2" />
              <p className="text-sm">Nenhuma meta ativa</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(goals ?? []).filter(g => g.status === 'ACTIVE').slice(0, 4).map(g => {
                const pct = Math.min(Math.round((Number(g.currentAmount) / Number(g.targetAmount)) * 100), 100)
                return (
                  <div key={g.id}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-semibold text-[var(--foreground)]">{g.name}</span>
                      <span className="text-[var(--muted-foreground)] font-medium">{pct}%</span>
                    </div>
                    <div className="progress-bar">
                      <div className="bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-[var(--muted-foreground)] mt-1">
                      <span>{formatCurrency(Number(g.currentAmount), currency)}</span>
                      <span>{formatCurrency(Number(g.targetAmount), currency)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Planned expenses */}
      {plannedMonths.length > 0 && (
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock size={16} className="text-[var(--primary)]" />
            <h3 className="text-sm font-bold text-[var(--foreground)]">Gastos planejados — próximos meses</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {plannedMonths.map(m => (
              <button
                key={`${m.year}-${m.month}`}
                onClick={() => navigate('/transacoes', { state: { year: m.year, month: m.month } })}
                className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 hover:bg-[var(--muted)] px-4 py-3.5 text-left transition-all hover:border-[var(--primary)]/30"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)] capitalize">{m.label} {m.year}</p>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{m.txs.length} lançamento{m.txs.length !== 1 ? 's' : ''}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-amber-500">{formatCurrency(m.total, currency)}</p>
                  <p className="text-xs text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity mt-0.5 font-semibold">Ver →</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
