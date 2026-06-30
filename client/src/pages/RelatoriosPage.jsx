import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { Download, BarChart2 } from 'lucide-react'
import api from '../lib/api'
import { formatCurrency, toApiDateTime } from '../lib/utils'
import CategoryExpensesBreakdown from '../components/CategoryExpensesBreakdown'

const TABS = ['Mensal', 'Anual', 'Categorias', 'Previsão']

const tooltipStyle = { borderRadius: 8, border: '1px solid var(--border)', background: 'var(--card)', fontSize: 12 }

export default function RelatoriosPage() {
  const location = useLocation()
  const [tab, setTab] = useState(location.state?.tab ?? 'Mensal')

  useEffect(() => {
    if (location.state?.tab) setTab(location.state.tab)
  }, [location.state?.tab])
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [allTime, setAllTime] = useState(false)

  const monthly = useQuery({
    queryKey: ['reports-monthly', month, year],
    queryFn: () => api.get(`/reports/monthly?month=${month}&year=${year}`).then(r => r.data),
    enabled: tab === 'Mensal',
  })

  const yearly = useQuery({
    queryKey: ['reports-yearly', year],
    queryFn: () => api.get(`/reports/yearly?year=${year}`).then(r => r.data),
    enabled: tab === 'Anual',
  })

  const categories = useQuery({
    queryKey: ['reports-categories', allTime ? 'all' : month, allTime ? 'all' : year, allTime],
    queryFn: () => api.get('/reports/categories', {
      params: allTime
        ? { type: 'EXPENSE' }
        : {
            type: 'EXPENSE',
            startDate: toApiDateTime(`${year}-${String(month).padStart(2, '0')}-01`),
            endDate: toApiDateTime(`${year}-${String(month).padStart(2, '0')}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`, true),
          },
    }).then(r => r.data),
    enabled: tab === 'Categorias',
  })

  const forecast = useQuery({
    queryKey: ['reports-forecast', 6],
    queryFn: () => api.get('/reports/forecast?months=6').then(r => r.data),
    enabled: tab === 'Previsão',
  })

  const isLoading = (tab === 'Mensal' && monthly.isLoading) || (tab === 'Anual' && yearly.isLoading) || (tab === 'Categorias' && categories.isLoading) || (tab === 'Previsão' && forecast.isLoading)

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex bg-[var(--muted)] rounded-xl p-1">
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${tab === t ? 'bg-[var(--card)] shadow-sm text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}>
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {tab === 'Categorias' && (
            <label className="flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allTime}
                onChange={e => setAllTime(e.target.checked)}
                className="rounded"
              />
              Todo o período
            </label>
          )}
          {tab !== 'Anual' && !(tab === 'Categorias' && allTime) && (
            <select value={month} onChange={e => setMonth(Number(e.target.value))} className="input-modern">
              {[...Array(12)].map((_, i) => <option key={i+1} value={i+1}>{new Date(2024, i).toLocaleDateString('pt-BR', { month: 'long' })}</option>)}
            </select>
          )}
          {!(tab === 'Categorias' && allTime) && (
            <select value={year} onChange={e => setYear(Number(e.target.value))} className="input-modern">
              {Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i).map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
          <a href={`/api/export/pdf?month=${month}&year=${year}`} target="_blank" className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
            <Download size={14} /> PDF
          </a>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}
          </div>
          <div className="skeleton h-64 rounded-xl" />
        </div>
      )}

      {/* Mensal */}
      {tab === 'Mensal' && monthly.data && !monthly.isLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'Receitas', value: monthly.data.income, color: 'text-green-600' },
              { label: 'Despesas', value: monthly.data.expense, color: 'text-red-500' },
              { label: 'Saldo', value: monthly.data.balance, color: monthly.data.balance >= 0 ? 'text-green-600' : 'text-red-500' },
            ].map(c => (
              <div key={c.label} className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 text-center">
                <p className="text-xs text-[var(--muted-foreground)] mb-1">{c.label}</p>
                <p className={`text-xl font-bold ${c.color}`}>{formatCurrency(c.value)}</p>
              </div>
            ))}
          </div>

          <div className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
            <h3 className="text-sm font-semibold mb-4 text-[var(--foreground)]">Top categorias (despesas)</h3>
            {(monthly.data.categories ?? []).length === 0 ? (
              <div className="flex flex-col items-center py-8 text-[var(--muted-foreground)]">
                <BarChart2 size={28} className="opacity-30 mb-2" />
                <p className="text-sm">Sem dados</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {(monthly.data.categories ?? []).slice(0, 8).map((c, i) => {
                  const pct = monthly.data.expense > 0 ? Math.round((c.total / monthly.data.expense) * 100) : 0
                  return (
                    <div key={i}>
                      <div className="flex items-center gap-3 mb-1">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ background: c.category.color }} />
                        <span className="text-sm text-[var(--foreground)] flex-1">{c.category.name}</span>
                        <span className="text-sm font-medium text-[var(--foreground)]">{formatCurrency(c.total)}</span>
                        <span className="text-xs text-[var(--muted-foreground)] w-10 text-right">{pct}%</span>
                      </div>
                      <div className="h-1 bg-[var(--muted)] rounded-full ml-6">
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: c.category.color }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Anual */}
      {tab === 'Anual' && yearly.data && !yearly.isLoading && (
        <div className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
          <h3 className="text-sm font-semibold mb-4 text-[var(--foreground)]">Receitas vs Despesas - {year}</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={yearly.data} barSize={14} barGap={4}>
              <XAxis dataKey="month" tickFormatter={m => new Date(2024, m-1).toLocaleDateString('pt-BR', { month: 'short' })} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v, n) => [formatCurrency(v), n === 'income' ? 'Receita' : 'Despesa']} contentStyle={tooltipStyle} />
              <Bar dataKey="income" fill="#22c55e" radius={[4, 4, 0, 0]} name="income" />
              <Bar dataKey="expense" fill="#ef4444" radius={[4, 4, 0, 0]} name="expense" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Categorias */}
      {tab === 'Categorias' && categories.data && !categories.isLoading && (
        <CategoryExpensesBreakdown
          data={categories.data ?? []}
          title="Despesas por categoria"
          subtitle={allTime
            ? 'Todo o período'
            : `${new Date(year, month - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`}
          showChart
          emptyMessage="Sem despesas no período selecionado"
        />
      )}

      {/* Previsão de caixa */}
      {tab === 'Previsão' && forecast.data && !forecast.isLoading && (
        <div className="space-y-4">
          <div className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 text-center">
            <p className="text-xs text-[var(--muted-foreground)]">Saldo atual (patrimônio líquido)</p>
            <p className="text-2xl font-extrabold text-[var(--foreground)]">{formatCurrency(forecast.data.currentBalance)}</p>
          </div>
          <div className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
            <h3 className="text-sm font-semibold mb-4 text-[var(--foreground)]">Projeção — próximos 6 meses</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={forecast.data.months ?? []} barSize={14} barGap={4}>
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} interval={0} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v, n) => [formatCurrency(v), n === 'projectedIncome' ? 'Receita prevista' : n === 'projectedExpense' ? 'Despesa prevista' : 'Saldo projetado']} contentStyle={tooltipStyle} />
                <Bar dataKey="projectedIncome" fill="#22c55e" radius={[4, 4, 0, 0]} name="projectedIncome" />
                <Bar dataKey="projectedExpense" fill="#ef4444" radius={[4, 4, 0, 0]} name="projectedExpense" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(forecast.data.months ?? []).map(m => (
              <div key={`${m.year}-${m.month}`} className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-4">
                <p className="text-sm font-semibold capitalize text-[var(--foreground)]">{m.label}</p>
                <div className="mt-2 space-y-1 text-xs">
                  <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Receitas</span><span className="text-emerald-600 font-medium">{formatCurrency(m.projectedIncome)}</span></div>
                  <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Despesas</span><span className="text-red-500 font-medium">{formatCurrency(m.projectedExpense)}</span></div>
                  <div className="flex justify-between pt-1 border-t border-[var(--border)]"><span className="text-[var(--muted-foreground)]">Saldo acumulado</span><span className={`font-bold ${m.projectedBalance >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>{formatCurrency(m.projectedBalance)}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
