import { useMemo, memo } from 'react'
import { useNavigate } from 'react-router-dom'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { ArrowRight } from 'lucide-react'
import { formatCurrency } from '../lib/utils'

const FALLBACK_COLORS = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#84cc16']

function normalizeItems(raw = []) {
  const total = raw.reduce((sum, item) => sum + Number(item.total ?? 0), 0)
  return raw
    .map((item, index) => {
      const amount = Number(item.total ?? 0)
      const category = item.category ?? {}
      return {
        id: category.id ?? `cat-${index}`,
        name: category.name ?? 'Sem categoria',
        color: category.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
        amount,
        count: item.count ?? 0,
        percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
      }
    })
    .sort((a, b) => b.amount - a.amount)
}

const CategoryRow = memo(function CategoryRow({ item, maxAmount, currency, onClick }) {
  const barWidth = maxAmount > 0 ? Math.max((item.amount / maxAmount) * 100, item.amount > 0 ? 2 : 0) : 0

  return (
    <button
      type="button"
      onClick={() => onClick?.(item.id)}
      className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-[var(--muted)]/60 transition-colors group"
    >
      <div className="flex items-center gap-3 mb-1.5">
        <span
          className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white/10"
          style={{ background: item.color }}
        />
        <span className="text-sm font-medium text-[var(--foreground)] flex-1 truncate">{item.name}</span>
        <span className="text-sm font-bold text-[var(--foreground)] shrink-0">{formatCurrency(item.amount, currency)}</span>
        <span className="text-xs text-[var(--muted-foreground)] w-12 text-right shrink-0">{item.percentage}%</span>
      </div>
      <div className="h-2 bg-[var(--muted)] rounded-full ml-6 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${barWidth}%`, background: item.color }}
        />
      </div>
      {item.count > 0 && (
        <p className="text-[11px] text-[var(--muted-foreground)] mt-1 ml-6">
          {item.count} lançamento{item.count !== 1 ? 's' : ''}
        </p>
      )}
    </button>
  )
})

export default function CategoryExpensesBreakdown({
  data = [],
  currency = 'BRL',
  title = 'Despesas por categoria',
  subtitle,
  showChart = true,
  showViewAllLink = false,
  viewAllTo = '/relatorios',
  compact = false,
  emptyMessage = 'Nenhuma despesa no período',
}) {
  const navigate = useNavigate()
  const items = useMemo(() => normalizeItems(data), [data])
  const total = useMemo(() => items.reduce((sum, i) => sum + i.amount, 0), [items])
  const maxAmount = items[0]?.amount ?? 0

  const chartData = useMemo(() => {
    if (items.length <= 6) return items
    const top = items.slice(0, 5)
    const othersTotal = items.slice(5).reduce((sum, i) => sum + i.amount, 0)
    return [
      ...top,
      { id: 'others', name: 'Outras', color: '#9ca3af', amount: othersTotal, percentage: total > 0 ? Math.round((othersTotal / total) * 1000) / 10 : 0, count: 0 },
    ]
  }, [items, total])

  function handleCategoryClick(categoryId) {
    if (!categoryId || categoryId === 'others') return
    navigate('/transacoes', { state: { categoryId } })
  }

  if (items.length === 0) {
    return (
      <div className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--foreground)]">{title}</h3>
            {subtitle && <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{subtitle}</p>}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-10 text-[var(--muted-foreground)]">
          <p className="text-sm font-medium">{emptyMessage}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold text-[var(--foreground)]">{title}</h3>
          {subtitle && <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{subtitle}</p>}
          <p className="text-lg font-extrabold text-[var(--foreground)] mt-1">{formatCurrency(total, currency)}</p>
          <p className="text-xs text-[var(--muted-foreground)]">{items.length} categoria{items.length !== 1 ? 's' : ''}</p>
        </div>
        {showViewAllLink && (
          <button
            type="button"
            onClick={() => navigate(viewAllTo, { state: { tab: 'Categorias' } })}
            className="text-xs font-semibold text-[var(--primary)] flex items-center gap-1 hover:underline shrink-0"
          >
            Ver detalhes <ArrowRight size={12} />
          </button>
        )}
      </div>

      <div className={compact ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-5 gap-5'}>
        {showChart && (
          <div className={compact ? '' : 'lg:col-span-2'}>
            <ResponsiveContainer width="100%" height={compact ? 180 : 220}>
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={compact ? 40 : 55}
                  outerRadius={compact ? 65 : 85}
                  paddingAngle={2}
                  cornerRadius={4}
                  onClick={(_, index) => handleCategoryClick(chartData[index]?.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {chartData.map(entry => (
                    <Cell key={entry.id} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, _name, props) => [
                    formatCurrency(value, currency),
                    props?.payload?.name ?? '',
                  ]}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: 'var(--card)',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <p className="text-center text-[11px] text-[var(--muted-foreground)]">
              Clique em uma fatia para filtrar transações
            </p>
          </div>
        )}

        <div className={showChart && !compact ? 'lg:col-span-3' : ''}>
          <div className={`space-y-0.5 overflow-y-auto pr-1 ${compact ? 'max-h-56' : 'max-h-80'}`}>
            {items.map(item => (
              <CategoryRow
                key={item.id}
                item={item}
                maxAmount={maxAmount}
                currency={currency}
                onClick={handleCategoryClick}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
