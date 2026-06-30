import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { Plus, CheckCircle, Circle, Trash2, CreditCard, Pencil, X, LayoutList, Grid3X3 } from 'lucide-react'
import { toast } from 'sonner'
import api from '../lib/api'
import { formatCurrency, formatDate, toApiDateTime, toDateInputValue, todayInputValue } from '../lib/utils'
import { useActiveAccounts } from '../hooks/useAccounts'
import { useCategories } from '../hooks/useCategories'

const inputCls = "input-modern"

function PlanFormModal({ open, onClose, accounts, categories, initial }) {
  const qc = useQueryClient()
  const isEditing = Boolean(initial)
  const [form, setForm] = useState({
    description: '', totalAmount: '', numberOfInstallments: 2,
    startDate: todayInputValue(), accountId: '', categoryId: '', notes: '',
  })

  useEffect(() => {
    if (open) {
      setForm(initial ? {
        description: initial.description,
        totalAmount: String(Number(initial.totalAmount)),
        numberOfInstallments: initial.entries?.length ?? 2,
        startDate: toDateInputValue(initial.entries?.[0]?.dueDate) || todayInputValue(),
        accountId: initial.accountId || '',
        categoryId: initial.categoryId || '',
        notes: initial.notes || '',
      } : {
        description: '', totalAmount: '', numberOfInstallments: 2,
        startDate: todayInputValue(), accountId: '', categoryId: '', notes: '',
      })
    }
  }, [open, initial])

  useEffect(() => {
    if (!open) return
    function handleEsc(e) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  if (!open) return null

  async function submit(e) {
    e.preventDefault()
    try {
      if (isEditing) {
        await api.patch(`/installments/${initial.id}`, {
          description: form.description,
          accountId: form.accountId || undefined,
          categoryId: form.categoryId || undefined,
          notes: form.notes || undefined,
        })
        toast.success('Parcelamento atualizado')
      } else {
        await api.post('/installments', {
          ...form,
          totalAmount: parseFloat(form.totalAmount),
          numberOfInstallments: parseInt(form.numberOfInstallments),
          startDate: toApiDateTime(form.startDate),
          accountId: form.accountId || undefined,
          categoryId: form.categoryId || undefined,
        })
        toast.success('Plano de parcelas criado')
      }
      qc.invalidateQueries({ queryKey: ['installments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao salvar')
    }
  }

  return (
    <Modal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{isEditing ? 'Editar parcelamento' : 'Novo parcelamento'}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]"><X size={16} /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Descricao</label>
            <input required value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className={inputCls} placeholder="Ex: Notebook Samsung" />
          </div>
          {!isEditing && (
            <>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Valor total (R$)</label>
                <input type="number" inputMode="decimal" step="0.01" required value={form.totalAmount} onChange={e => setForm(p => ({ ...p, totalAmount: e.target.value }))} className={inputCls} placeholder="0,00" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Numero de parcelas</label>
                <input type="number" min="2" max="360" required value={form.numberOfInstallments} onChange={e => setForm(p => ({ ...p, numberOfInstallments: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Primeira parcela em</label>
                <input type="date" required value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} className={inputCls} />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Cartao ou carteira</label>
            <select value={form.accountId} onChange={e => setForm(p => ({ ...p, accountId: e.target.value }))} className={inputCls}>
              <option value="">Nao lancar automaticamente</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}{a.type === 'CREDIT_CARD' ? ' - cartao' : ''}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Categoria</label>
            <select value={form.categoryId} onChange={e => setForm(p => ({ ...p, categoryId: e.target.value }))} className={inputCls}>
              <option value="">Selecione...</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {!isEditing && form.totalAmount && form.numberOfInstallments > 1 && (
            <p className="text-xs text-[var(--muted-foreground)] bg-[var(--muted)] p-2.5 rounded-xl">
              Aprox. {formatCurrency(parseFloat(form.totalAmount || 0) / parseInt(form.numberOfInstallments || 1))} por parcela
            </p>
          )}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">Cancelar</button>
            <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 transition-opacity">
              {isEditing ? 'Salvar' : 'Criar'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </Modal>
  )
}

function PlanCard({ plan, accounts, onEdit, onDelete, onToggleEntry, togglingEntry }) {
  const [viewMode, setViewMode] = useState('grid')
  const paid = plan.entries.filter(e => e.isPaid).length
  const total = plan.entries.length
  const paidAmount = plan.entries.filter(e => e.isPaid).reduce((s, e) => s + Number(e.amount), 0)
  const planAccount = accounts.find(a => a.id === plan.accountId)
  const isCardPlan = planAccount?.type === 'CREDIT_CARD'
  const launchedEntries = plan.entries.filter(e => (e.transactions ?? []).some(tx => !tx.deletedAt)).length
  const progressCount = isCardPlan ? launchedEntries : paid
  const progressAmount = isCardPlan ? Number(plan.totalAmount) : paidAmount
  const showTableToggle = total >= 12

  const now = new Date()
  const currentMonthEntry = plan.entries.find(e => {
    const d = new Date(e.dueDate)
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  })

  return (
    <div className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
      <div className="flex items-start justify-between mb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-[var(--foreground)]">{plan.description}</h3>
            {currentMonthEntry && !isCardPlan && !currentMonthEntry.isPaid && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 shrink-0">
                Parcela {currentMonthEntry.installmentNumber}a vence este mês
              </span>
            )}
          </div>
          <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
            {isCardPlan
              ? `${launchedEntries}/${total} lançadas no cartão`
              : `${paid}/${total} pagas`}
            {' · '}{formatCurrency(progressAmount)} de {formatCurrency(Number(plan.totalAmount))}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-2">
          {showTableToggle && (
            <button
              onClick={() => setViewMode(v => v === 'grid' ? 'table' : 'grid')}
              aria-label={viewMode === 'grid' ? 'Ver como tabela' : 'Ver como grade'}
              title={viewMode === 'grid' ? 'Ver como tabela' : 'Ver como grade'}
              className="p-1.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
            >
              {viewMode === 'grid' ? <LayoutList size={14} /> : <Grid3X3 size={14} />}
            </button>
          )}
          <button onClick={() => onEdit(plan)} aria-label={`Editar ${plan.description}`} title="Editar" className="p-1.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors">
            <Pencil size={14} />
          </button>
          <button onClick={() => onDelete(plan)} aria-label={`Remover ${plan.description}`} title="Remover" className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50 text-[var(--muted-foreground)] transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="h-2 bg-[var(--muted)] rounded-full mb-4">
        <div className="h-full bg-[var(--primary)] rounded-full transition-all duration-500" style={{ width: `${Math.round((progressCount / total) * 100)}%` }} />
      </div>

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
          {plan.entries.map(entry => {
            const launched = isCardPlan && (entry.transactions ?? []).some(tx => !tx.deletedAt)
            const active = launched || entry.isPaid
            return (
              <button
                key={entry.id}
                disabled={isCardPlan || togglingEntry === entry.id}
                onClick={() => !isCardPlan && togglingEntry !== entry.id && onToggleEntry(plan.id, entry.id, !entry.isPaid)}
                title={isCardPlan ? 'Parcela lançada na fatura do cartão — controlada automaticamente' : entry.isPaid ? 'Clique para reabrir parcela' : 'Clique para marcar como paga'}
                className={`flex flex-col items-center p-2.5 rounded-xl border text-xs transition-all ${active ? 'border-green-300 bg-green-50 text-green-700 dark:bg-green-950/30 dark:border-green-800 dark:text-green-400' : 'border-[var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)] hover:border-[var(--primary)] hover:bg-[var(--primary)]/5'} ${isCardPlan ? 'cursor-default' : 'cursor-pointer'}`}
              >
                {active ? <CheckCircle size={16} /> : <Circle size={16} />}
                <span className="mt-1 font-medium">{entry.installmentNumber}a</span>
                <span>{formatCurrency(Number(entry.amount))}</span>
                <span className="text-[10px] opacity-70">{formatDate(entry.dueDate)}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--muted)] border-b border-[var(--border)]">
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted-foreground)]">#</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-[var(--muted-foreground)]">Vencimento</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-[var(--muted-foreground)]">Valor</th>
                <th className="px-3 py-2 text-center text-xs font-medium text-[var(--muted-foreground)]">Status</th>
                {!isCardPlan && <th className="px-3 py-2 text-center text-xs font-medium text-[var(--muted-foreground)]">Ação</th>}
              </tr>
            </thead>
            <tbody>
              {plan.entries.map(entry => {
                const launched = isCardPlan && (entry.transactions ?? []).some(tx => !tx.deletedAt)
                const active = launched || entry.isPaid
                return (
                  <tr key={entry.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--muted)]/50 transition-colors">
                    <td className="px-3 py-2 font-medium text-[var(--foreground)]">{entry.installmentNumber}a</td>
                    <td className="px-3 py-2 text-[var(--muted-foreground)]">{formatDate(entry.dueDate)}</td>
                    <td className="px-3 py-2 text-right font-medium text-[var(--foreground)]">{formatCurrency(Number(entry.amount))}</td>
                    <td className="px-3 py-2 text-center">
                      {active ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
                          <CheckCircle size={13} /> {isCardPlan ? 'Lançada' : 'Paga'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
                          <Circle size={13} /> Pendente
                        </span>
                      )}
                    </td>
                    {!isCardPlan && (
                      <td className="px-3 py-2 text-center">
                        <button
                          disabled={togglingEntry === entry.id}
                          onClick={() => togglingEntry !== entry.id && onToggleEntry(plan.id, entry.id, !entry.isPaid)}
                          className="text-xs px-2 py-0.5 rounded border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors disabled:opacity-50"
                        >
                          {togglingEntry === entry.id ? '...' : entry.isPaid ? 'Reabrir' : 'Pagar'}
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function ParcelasPage() {
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const { data: accounts = [] } = useActiveAccounts()
  const { data: categories = [] } = useCategories('EXPENSE')
  const qc = useQueryClient()

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['installments'],
    queryFn: () => api.get('/installments').then(r => r.data),
  })

  const [togglingEntry, setTogglingEntry] = useState(null)

  async function toggleEntry(planId, entryId, isPaid) {
    setTogglingEntry(entryId)
    try {
      const plan = plans.find(p => p.id === planId)
      const defaultAccount = accounts[0]?.id
      const defaultCategory = categories[0]?.id
      await api.patch(`/installments/${planId}/entries/${entryId}`, {
        isPaid,
        accountId: isPaid ? (plan?.accountId || defaultAccount) : undefined,
        categoryId: isPaid ? (plan?.categoryId || defaultCategory) : undefined,
      })
      qc.invalidateQueries({ queryKey: ['installments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
      toast.success(isPaid ? 'Parcela marcada como paga' : 'Parcela reaberta')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao atualizar parcela')
    } finally {
      setTogglingEntry(null)
    }
  }

  async function deletePlan(plan) {
    setDeleting(true)
    try {
      await api.delete(`/installments/${plan.id}`)
      qc.invalidateQueries({ queryKey: ['installments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
      toast.success('Plano removido')
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao remover')
    } finally {
      setDeleting(false)
    }
  }

  function openEdit(plan) {
    setEditing(plan)
    setModal(true)
  }

  function closeModal() {
    setModal(false)
    setEditing(null)
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button onClick={() => { setEditing(null); setModal(true) }} className="btn-primary text-sm">
          <Plus size={15} /> Novo parcelamento
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => <div key={i} className="skeleton h-48 rounded-xl" />)}
        </div>
      ) : plans.length === 0 ? (
          <div className="text-center py-16 text-[var(--muted-foreground)]">
            <CreditCard size={48} className="mx-auto mb-4 opacity-30" />
            <p className="text-lg font-medium">Nenhum parcelamento</p>
            <p className="text-sm mt-1">Crie um parcelamento para controlar suas compras parceladas</p>
          </div>
        ) : (
          <div className="space-y-4">
            {plans.map(plan => (
              <PlanCard
                key={plan.id}
                plan={plan}
                accounts={accounts}
                onEdit={openEdit}
                onDelete={setDeleteTarget}
                onToggleEntry={toggleEntry}
                togglingEntry={togglingEntry}
              />
            ))}
          </div>
        )}

      <PlanFormModal open={modal} onClose={closeModal} accounts={accounts} categories={categories} initial={editing} />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover parcelamento"
        message={`Tem certeza que deseja remover "${deleteTarget?.description}"? As transações já registradas não serão afetadas.`}
        onConfirm={() => deletePlan(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        loading={deleting}
        danger
      />
    </div>
  )
}
