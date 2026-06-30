import { useState, useEffect } from 'react'
import {
  Plus, Pencil, Trash2, TrendingUp, TrendingDown, BarChart3, DollarSign,
  ChevronDown, ChevronUp, PiggyBank, ArrowDownLeft, ArrowUpRight, X,
} from 'lucide-react'
import { toast } from 'sonner'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { formatCurrency, formatDate, toApiDateTime, todayInputValue } from '../lib/utils'
import { useAccounts } from '../hooks/useAccounts'
import {
  useInvestments, useCreateInvestment, useUpdateInvestment, useDeleteInvestment,
  useAddOperation, useRemoveOperation,
  useAddDividend, useRemoveDividend,
  useInvestment, useUpdatePrice,
} from '../hooks/useInvestments'

const TYPE_LABELS = { FII: 'FII', ACAO: 'Ação', ETF: 'ETF', BDR: 'BDR', CRIPTO: 'Cripto', OTHER: 'Outro' }
const TYPE_OPTIONS = Object.entries(TYPE_LABELS)

const SECTOR_LABELS = {
  LOGISTICA: 'Logística', SHOPPING: 'Shopping', LAJES_CORPORATIVAS: 'Lajes',
  RESIDENCIAL: 'Residencial', AGRO: 'Agro', PAPEL: 'Papel/CRI',
  RECEBIVEL: 'Recebíveis', HOTEL: 'Hotel', FUNDO_DE_FUNDO: 'FoF',
  HIBRIDO: 'Híbrido', OTHER: 'Outro',
}
const SECTOR_OPTIONS = Object.entries(SECTOR_LABELS)

const SECTOR_COLORS = {
  LOGISTICA: '#3b82f6', SHOPPING: '#f97316', LAJES_CORPORATIVAS: '#8b5cf6',
  RESIDENCIAL: '#ec4899', AGRO: '#22c55e', PAPEL: '#06b6d4',
  RECEBIVEL: '#10b981', HOTEL: '#eab308', FUNDO_DE_FUNDO: '#f59e0b',
  HIBRIDO: '#6366f1', OTHER: '#94a3b8',
}

const DEFAULT_COLORS = ['#6366f1', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6']

// ─── INVESTMENT MODAL ────────────────────────────────────────────────────────

function InvestmentModal({ open, onClose, initial }) {
  const create = useCreateInvestment()
  const update = useUpdateInvestment()
  const isEdit = !!initial
  const [form, setForm] = useState(() => initial ? {
    ticker: initial.ticker, name: initial.name, type: initial.type,
    sector: initial.sector ?? '', currentPrice: initial.currentPrice ? String(Number(initial.currentPrice)) : '',
    color: initial.color ?? '#6366f1', icon: initial.icon ?? '', notes: initial.notes ?? '',
  } : {
    ticker: '', name: '', type: 'FII', sector: '', currentPrice: '', color: '#6366f1', icon: '', notes: '',
  })

  if (!open) return null
  const inp = 'input-modern'

  async function submit(e) {
    e.preventDefault()
    if (!form.ticker.trim()) return toast.error('Ticker é obrigatório')
    if (!form.name.trim()) return toast.error('Nome é obrigatório')
    const payload = {
      ticker: form.ticker.trim(),
      name: form.name.trim(),
      type: form.type,
      sector: form.sector || null,
      currentPrice: form.currentPrice ? parseFloat(form.currentPrice) : null,
      color: form.color || null,
      icon: form.icon.trim() || null,
      notes: form.notes.trim() || null,
    }
    try {
      if (isEdit) await update.mutateAsync({ id: initial.id, ...payload })
      else await create.mutateAsync(payload)
      onClose()
    } catch {}
  }

  const isPending = create.isPending || update.isPending

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-md shadow-xl animate-slide-up max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
          <h2 className="text-lg font-semibold mb-5 text-[var(--foreground)]">
            {isEdit ? 'Editar investimento' : 'Novo investimento'}
          </h2>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Ticker</label>
                <input required value={form.ticker} onChange={e => setForm(p => ({ ...p, ticker: e.target.value.toUpperCase() }))} className={inp} placeholder="MXRF11" maxLength={20} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Tipo</label>
                <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className={inp}>
                  {TYPE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Nome</label>
              <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className={inp} placeholder="Maxi Renda FII" />
            </div>
            {form.type === 'FII' && (
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Setor</label>
                <select value={form.sector} onChange={e => setForm(p => ({ ...p, sector: e.target.value }))} className={inp}>
                  <option value="">Selecione...</option>
                  {SECTOR_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Cotação atual (R$)</label>
              <input type="number" inputMode="decimal" step="0.01" value={form.currentPrice} onChange={e => setForm(p => ({ ...p, currentPrice: e.target.value }))} className={inp} placeholder="0,00" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-2 text-[var(--muted-foreground)]">Cor</label>
              <div className="flex gap-2 flex-wrap">
                {DEFAULT_COLORS.map(c => (
                  <button key={c} type="button" onClick={() => setForm(p => ({ ...p, color: c }))}
                    className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
                    style={{ background: c, borderColor: form.color === c ? 'white' : 'transparent' }} />
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
              <button type="submit" disabled={isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
                {isPending ? 'Salvando…' : isEdit ? 'Salvar' : 'Criar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Modal>
  )
}

// ─── OPERATION MODAL ─────────────────────────────────────────────────────────

function OperationModal({ open, onClose, investment, accounts }) {
  const addOp = useAddOperation()
  const [form, setForm] = useState({
    type: 'BUY', quantity: '', price: '', fees: '0', date: todayInputValue(), accountId: '', notes: '',
  })

  if (!open) return null
  const inp = 'input-modern'
  const qty = parseFloat(form.quantity || 0)
  const price = parseFloat(form.price || 0)
  const fees = parseFloat(form.fees || 0)
  const total = form.type === 'BUY' ? qty * price + fees : qty * price - fees

  async function submit(e) {
    e.preventDefault()
    if (qty <= 0) return toast.error('Quantidade deve ser maior que zero')
    if (price <= 0) return toast.error('Preço deve ser maior que zero')
    if (!form.accountId) return toast.error('Selecione uma conta')
    try {
      await addOp.mutateAsync({
        investmentId: investment.id,
        type: form.type,
        quantity: qty,
        price,
        fees,
        date: toApiDateTime(form.date),
        accountId: form.accountId,
        notes: form.notes || null,
      })
      onClose()
    } catch {}
  }

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
          <h2 className="text-lg font-semibold mb-1 text-[var(--foreground)]">Operação — {investment.ticker}</h2>
          <p className="text-xs text-[var(--muted-foreground)] mb-5">{investment.name}</p>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--muted)] p-1">
              {['BUY', 'SELL'].map(t => (
                <button type="button" key={t} onClick={() => setForm(p => ({ ...p, type: t }))}
                  className={`py-2 rounded-xl text-sm font-semibold transition-colors ${form.type === t ? (t === 'BUY' ? 'bg-green-500 text-white shadow-sm' : 'bg-red-500 text-white shadow-sm') : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}>
                  {t === 'BUY' ? 'Compra' : 'Venda'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Quantidade</label>
                <input type="number" inputMode="decimal" step="any" required value={form.quantity} onChange={e => setForm(p => ({ ...p, quantity: e.target.value }))} className={inp} placeholder="50" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Preço (R$/cota)</label>
                <input type="number" inputMode="decimal" step="0.01" required value={form.price} onChange={e => setForm(p => ({ ...p, price: e.target.value }))} className={inp} placeholder="9,85" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Taxas/Corretagem</label>
                <input type="number" inputMode="decimal" step="0.01" value={form.fees} onChange={e => setForm(p => ({ ...p, fees: e.target.value }))} className={inp} placeholder="0" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Data</label>
                <input type="date" required value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} className={inp} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Conta</label>
              <select required value={form.accountId} onChange={e => setForm(p => ({ ...p, accountId: e.target.value }))} className={inp}>
                <option value="">Selecione a conta…</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            {total > 0 && (
              <div className="rounded-xl bg-[var(--muted)] p-3 text-center">
                <p className="text-xs text-[var(--muted-foreground)]">Total</p>
                <p className={`text-xl font-bold ${form.type === 'BUY' ? 'text-red-500' : 'text-green-600'}`}>
                  {form.type === 'BUY' ? '-' : '+'}{formatCurrency(total)}
                </p>
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
              <button type="submit" disabled={addOp.isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
                {addOp.isPending ? 'Registrando…' : 'Registrar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Modal>
  )
}

// ─── DIVIDEND MODAL ──────────────────────────────────────────────────────────

function DividendModal({ open, onClose, investment, quantityHeld, accounts }) {
  const addDiv = useAddDividend()
  const [form, setForm] = useState({
    amountPerShare: '', quantity: quantityHeld > 0 ? String(quantityHeld) : '',
    paymentDate: todayInputValue(), referenceDate: '', accountId: '', notes: '',
  })

  if (!open) return null
  const inp = 'input-modern'
  const aps = parseFloat(form.amountPerShare || 0)
  const qty = parseFloat(form.quantity || 0)
  const total = aps * qty

  async function submit(e) {
    e.preventDefault()
    if (aps <= 0) return toast.error('Valor por cota deve ser maior que zero')
    if (qty <= 0) return toast.error('Quantidade deve ser maior que zero')
    if (!form.accountId) return toast.error('Selecione uma conta')
    try {
      await addDiv.mutateAsync({
        investmentId: investment.id,
        amountPerShare: aps,
        quantity: qty,
        paymentDate: toApiDateTime(form.paymentDate),
        referenceDate: form.referenceDate ? toApiDateTime(form.referenceDate) : null,
        accountId: form.accountId,
        notes: form.notes || null,
      })
      onClose()
    } catch {}
  }

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
          <h2 className="text-lg font-semibold mb-1 text-[var(--foreground)]">Provento — {investment.ticker}</h2>
          <p className="text-xs text-[var(--muted-foreground)] mb-5">{investment.name}</p>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">R$ / cota</label>
                <input type="number" inputMode="decimal" step="0.000001" required value={form.amountPerShare} onChange={e => setForm(p => ({ ...p, amountPerShare: e.target.value }))} className={inp} placeholder="0,10" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Cotas</label>
                <input type="number" inputMode="decimal" step="any" required value={form.quantity} onChange={e => setForm(p => ({ ...p, quantity: e.target.value }))} className={inp} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Data pagamento</label>
                <input type="date" required value={form.paymentDate} onChange={e => setForm(p => ({ ...p, paymentDate: e.target.value }))} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Data COM (opc.)</label>
                <input type="date" value={form.referenceDate} onChange={e => setForm(p => ({ ...p, referenceDate: e.target.value }))} className={inp} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Conta que recebe</label>
              <select required value={form.accountId} onChange={e => setForm(p => ({ ...p, accountId: e.target.value }))} className={inp}>
                <option value="">Selecione…</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            {total > 0 && (
              <div className="rounded-xl bg-[var(--muted)] p-3 text-center">
                <p className="text-xs text-[var(--muted-foreground)]">Total do provento</p>
                <p className="text-xl font-bold text-green-600">+{formatCurrency(total)}</p>
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
              <button type="submit" disabled={addDiv.isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
                {addDiv.isPending ? 'Registrando…' : 'Registrar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Modal>
  )
}

// ─── HISTORY PANEL ───────────────────────────────────────────────────────────

function HistoryPanel({ investmentId, onRemoveOp, onRemoveDiv }) {
  const { data: detail } = useInvestment(investmentId)
  const ops = detail?.operations ?? []
  const divs = detail?.dividends ?? []

  if (ops.length === 0 && divs.length === 0) {
    return <p className="text-xs text-[var(--muted-foreground)] py-2">Nenhuma operação ainda.</p>
  }

  return (
    <div className="space-y-3 pt-2">
      {ops.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wide mb-1">Operações</p>
          <div className="space-y-1">
            {ops.map(op => (
              <div key={op.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--muted)]/40 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  {op.type === 'BUY'
                    ? <ArrowDownLeft size={12} className="text-green-500" />
                    : <ArrowUpRight size={12} className="text-red-400" />}
                  <span className="font-medium text-[var(--foreground)]">
                    {op.type === 'BUY' ? 'Compra' : 'Venda'} {Number(op.quantity)} × {formatCurrency(Number(op.price))}
                  </span>
                  <span className="text-[var(--muted-foreground)]">{formatDate(op.date)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(op.totalAmount))}</span>
                  <button onClick={() => onRemoveOp(op.id)} className="p-1 rounded hover:bg-red-500/10 hover:text-red-400 text-[var(--muted-foreground)]"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {divs.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wide mb-1">Proventos</p>
          <div className="space-y-1">
            {divs.map(div => (
              <div key={div.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--muted)]/40 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <DollarSign size={12} className="text-emerald-400" />
                  <span className="font-medium text-[var(--foreground)]">
                    R${Number(div.amountPerShare).toFixed(4)}/cota × {Number(div.quantity)}
                  </span>
                  <span className="text-[var(--muted-foreground)]">{formatDate(div.paymentDate)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-emerald-400">+{formatCurrency(Number(div.totalAmount))}</span>
                  <button onClick={() => onRemoveDiv(div.id)} className="p-1 rounded hover:bg-red-500/10 hover:text-red-400 text-[var(--muted-foreground)]"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── INVESTMENT CARD ─────────────────────────────────────────────────────────

function InvestmentCard({ inv, onEdit, onDelete, onOperation, onDividend, onRemoveOp, onRemoveDiv }) {
  const [expanded, setExpanded] = useState(false)
  const color = inv.color ?? '#6366f1'
  const quantityHeld = inv.quantityHeld ?? 0
  const avgCost = inv.avgCost ?? 0
  const currentValue = inv.currentValue
  const unrealizedPnL = inv.unrealizedPnL
  const pnlPercent = inv.unrealizedPnLPercent
  const totalDividends = inv.totalDividends ?? 0
  const sectorColor = inv.sector ? SECTOR_COLORS[inv.sector] ?? '#94a3b8' : null

  return (
    <div className="card-modern rounded-2xl p-5 flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
            style={{ background: color + '20', color }}>
            {inv.icon || inv.ticker.slice(0, 2)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-bold text-[var(--foreground)] leading-tight">{inv.ticker}</p>
              {inv.sector && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: sectorColor + '20', color: sectorColor }}>
                  {SECTOR_LABELS[inv.sector] ?? inv.sector}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate max-w-[180px]">{inv.name}</p>
          </div>
        </div>
        <div className="flex gap-1 shrink-0">
          <button onClick={onEdit} className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"><Pencil size={14} /></button>
          <button onClick={onDelete} className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:bg-red-500/10 hover:text-red-400 transition-colors"><Trash2 size={14} /></button>
        </div>
      </div>

      {/* Metrics */}
      {quantityHeld > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--muted-foreground)]">Cotas</span>
              <span className="font-semibold text-[var(--foreground)]">{quantityHeld}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--muted-foreground)]">PM</span>
              <span className="font-semibold text-[var(--foreground)]">{formatCurrency(avgCost)}</span>
            </div>
            {inv.currentPrice && (
              <div className="flex justify-between">
                <span className="text-[var(--muted-foreground)]">Cotação</span>
                <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(inv.currentPrice))}</span>
              </div>
            )}
            {currentValue !== null && (
              <div className="flex justify-between">
                <span className="text-[var(--muted-foreground)]">Valor</span>
                <span className="font-semibold text-[var(--foreground)]">{formatCurrency(currentValue)}</span>
              </div>
            )}
          </div>

          {/* P&L + Dividends */}
          <div className="grid grid-cols-2 gap-2">
            {unrealizedPnL !== null && (
              <div className="rounded-xl p-2.5 bg-[var(--muted)]/40">
                <p className="text-[10px] text-[var(--muted-foreground)] mb-0.5 flex items-center gap-1">
                  {unrealizedPnL >= 0 ? <TrendingUp size={10} className="text-green-500" /> : <TrendingDown size={10} className="text-red-400" />}
                  P&L
                </p>
                <p className={`text-sm font-bold ${unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {unrealizedPnL >= 0 ? '+' : ''}{formatCurrency(unrealizedPnL)}
                  {pnlPercent !== null && <span className="text-[10px] ml-1 font-medium">({pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(1)}%)</span>}
                </p>
              </div>
            )}
            <div className="rounded-xl p-2.5 bg-[var(--muted)]/40">
              <p className="text-[10px] text-[var(--muted-foreground)] mb-0.5 flex items-center gap-1">
                <DollarSign size={10} className="text-emerald-400" /> Proventos
              </p>
              <p className="text-sm font-bold text-emerald-400">
                {totalDividends > 0 ? '+' : ''}{formatCurrency(totalDividends)}
              </p>
            </div>
          </div>
        </>
      ) : (
        <p className="text-xs text-[var(--muted-foreground)] py-2">Nenhuma operação registrada.</p>
      )}

      {/* Action buttons */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={onOperation} className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border)] text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
          <Plus size={13} /> Operação
        </button>
        <button onClick={onDividend} className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border)] text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
          <DollarSign size={13} /> Provento
        </button>
        <button onClick={() => setExpanded(!expanded)} className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-colors">
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {/* Expandable history */}
      {expanded && (
        <HistoryPanel
          investmentId={inv.id}
          onRemoveOp={opId => onRemoveOp(inv.id, opId)}
          onRemoveDiv={divId => onRemoveDiv(inv.id, divId)}
        />
      )}
    </div>
  )
}

// ─── PAGE ────────────────────────────────────────────────────────────────────

export default function InvestimentosPage() {
  const { data: investments = [], isLoading } = useInvestments()
  const { data: accounts = [] } = useAccounts()
  const deleteInv = useDeleteInvestment()
  const removeOp = useRemoveOperation()
  const removeDiv = useRemoveDividend()

  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [opTarget, setOpTarget] = useState(null)
  const [divTarget, setDivTarget] = useState(null)

  const activeAccounts = accounts.filter(a => a.isActive)

  function openNew() { setEditTarget(null); setModalOpen(true) }
  function openEdit(inv) { setEditTarget(inv); setModalOpen(true) }
  function closeModal() { setModalOpen(false); setEditTarget(null) }

  async function confirmDelete() {
    if (!deleteTarget) return
    await deleteInv.mutateAsync(deleteTarget.id)
    setDeleteTarget(null)
  }

  // Summaries
  const totalInvested = investments.reduce((s, i) => s + (i.totalInvested ?? 0), 0)
  const totalCurrentValue = investments.reduce((s, i) => s + (i.currentValue ?? 0), 0)
  const totalPnL = investments.reduce((s, i) => s + (i.unrealizedPnL ?? 0), 0)
  const totalDividends = investments.reduce((s, i) => s + (i.totalDividends ?? 0), 0)
  const hasCurrentValues = investments.some(i => i.currentValue !== null)

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">Investimentos</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-0.5">Acompanhe sua carteira de FIIs e outros ativos</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium">
          <Plus size={16} /> Novo ativo
        </button>
      </div>

      {/* Summary */}
      {investments.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="card-modern rounded-2xl p-4">
            <p className="text-xs text-[var(--muted-foreground)] mb-1">Total investido</p>
            <p className="text-xl font-bold text-[var(--foreground)]">{formatCurrency(totalInvested)}</p>
          </div>
          {hasCurrentValues && (
            <div className="card-modern rounded-2xl p-4">
              <p className="text-xs text-[var(--muted-foreground)] mb-1">Valor atual</p>
              <p className="text-xl font-bold text-[var(--foreground)]">{formatCurrency(totalCurrentValue)}</p>
            </div>
          )}
          {hasCurrentValues && (
            <div className="card-modern rounded-2xl p-4">
              <p className="text-xs text-[var(--muted-foreground)] mb-1">Lucro / Prejuízo</p>
              <p className={`text-xl font-bold ${totalPnL >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                {totalPnL >= 0 ? '+' : ''}{formatCurrency(totalPnL)}
              </p>
            </div>
          )}
          <div className="card-modern rounded-2xl p-4">
            <p className="text-xs text-[var(--muted-foreground)] mb-1">Total proventos</p>
            <p className="text-xl font-bold text-emerald-400">+{formatCurrency(totalDividends)}</p>
          </div>
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-64 rounded-2xl" />)}
        </div>
      ) : investments.length === 0 ? (
        <div className="text-center py-20 text-[var(--muted-foreground)]">
          <BarChart3 size={48} className="mx-auto mb-4 opacity-30" />
          <p className="font-medium">Nenhum investimento ainda</p>
          <p className="text-sm mt-1">Adicione seu primeiro FII ou ativo para acompanhar.</p>
          <button onClick={openNew} className="btn-primary mt-4 px-5 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2">
            <Plus size={15} /> Adicionar ativo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {investments.map(inv => (
            <InvestmentCard
              key={inv.id}
              inv={inv}
              onEdit={() => openEdit(inv)}
              onDelete={() => setDeleteTarget(inv)}
              onOperation={() => setOpTarget(inv)}
              onDividend={() => setDivTarget(inv)}
              onRemoveOp={(invId, opId) => removeOp.mutate({ investmentId: invId, operationId: opId })}
              onRemoveDiv={(invId, divId) => removeDiv.mutate({ investmentId: invId, dividendId: divId })}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      {modalOpen && <InvestmentModal open={modalOpen} onClose={closeModal} initial={editTarget} />}

      {opTarget && (
        <OperationModal
          open={!!opTarget}
          onClose={() => setOpTarget(null)}
          investment={opTarget}
          accounts={activeAccounts}
        />
      )}

      {divTarget && (
        <DividendModal
          open={!!divTarget}
          onClose={() => setDivTarget(null)}
          investment={divTarget}
          quantityHeld={divTarget.quantityHeld ?? 0}
          accounts={activeAccounts}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          open={!!deleteTarget}
          title="Remover investimento"
          description={`Remover "${deleteTarget.ticker} — ${deleteTarget.name}"? Operações e proventos vinculados (e suas transações) serão removidos.`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
          confirmLabel="Remover"
          danger
        />
      )}
    </div>
  )
}
