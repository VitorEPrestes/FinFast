import { useState, useEffect } from 'react'
import { Plus, Trash2, Pencil, Wallet } from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { toast } from 'sonner'
import { useBudgetStatus, useCreateBudget, useUpdateBudget, useDeleteBudget } from '../hooks/useBudgets'
import { useCategories } from '../hooks/useCategories'
import { formatCurrency } from '../lib/utils'

function emptyBudgetForm() {
  const now = new Date()
  return {
    categoryId: '',
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    limitAmount: '',
    alertAt: 80,
  }
}

function BudgetModal({ open, onClose, initial, categories }) {
  const create = useCreateBudget()
  const update = useUpdateBudget()
  const [form, setForm] = useState(() => initial || emptyBudgetForm())

  useEffect(() => {
    if (!open) return
    function handleEsc(e) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  if (!open) return null
  const inputCls = "input-modern"

  async function submit(e) {
    e.preventDefault()
    try {
      const payload = {
        categoryId: form.categoryId,
        limitAmount: parseFloat(form.limitAmount),
        month: parseInt(form.month),
        year: parseInt(form.year),
        alertAt: parseInt(form.alertAt),
      }
      if (initial?.id) await update.mutateAsync({ ...payload, id: initial.id })
      else await create.mutateAsync(payload)
      toast.success(initial ? 'Orcamento atualizado' : 'Orcamento criado')
      onClose()
    } catch (err) { toast.error(err.response?.data?.error || 'Erro ao salvar') }
  }

  return (
    <Modal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold mb-5 text-[var(--foreground)]">{initial ? 'Editar' : 'Novo'} orcamento</h2>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Categoria</label>
            <select required value={form.categoryId} onChange={e => setForm(p => ({ ...p, categoryId: e.target.value }))} className={inputCls}>
              <option value="">Selecione...</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Mes</label>
              <select value={form.month} onChange={e => setForm(p => ({ ...p, month: e.target.value }))} className={inputCls}>
                {[...Array(12)].map((_, i) => <option key={i+1} value={i+1}>{new Date(2024, i).toLocaleDateString('pt-BR', { month: 'long' })}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Ano</label>
              <input type="number" value={form.year} onChange={e => setForm(p => ({ ...p, year: e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Limite (R$)</label>
            <input type="number" inputMode="decimal" step="0.01" required value={form.limitAmount} onChange={e => setForm(p => ({ ...p, limitAmount: e.target.value }))} className={inputCls} placeholder="0,00" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Alertar em (%)</label>
            <input type="number" min="1" max="100" value={form.alertAt} onChange={e => setForm(p => ({ ...p, alertAt: e.target.value }))} className={inputCls} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
            <button type="submit" disabled={create.isPending || update.isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
              {(create.isPending || update.isPending) ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </Modal>
  )
}

export default function OrcamentosPage() {
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const { data: status = [], isLoading } = useBudgetStatus()
  const { data: categories = [] } = useCategories('EXPENSE')
  const deleteBudget = useDeleteBudget()

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button onClick={() => { setEditing(null); setModal(true) }} className="btn-primary text-sm">
          <Plus size={15} /> Novo orçamento
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-36 rounded-xl" />)}
        </div>
      ) : status.length === 0 ? (
        <div className="text-center py-16 text-[var(--muted-foreground)]">
          <Wallet size={48} className="mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium">Nenhum orcamento</p>
          <p className="text-sm mt-1">Defina limites por categoria para controlar seus gastos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {status.map(b => (
            <div key={b.id} className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: b.category.color }} />
                  <span className="font-semibold text-[var(--foreground)]">{b.category.name}</span>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setEditing({ ...b, limitAmount: Number(b.limitAmount) }); setModal(true) }} aria-label={`Editar orcamento de ${b.category.name}`} title="Editar orcamento" className="p-1.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"><Pencil size={14} /></button>
                  <button onClick={() => setDeleteTarget(b)} aria-label={`Remover orcamento de ${b.category.name}`} title="Remover orcamento" className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50 text-[var(--muted-foreground)] transition-colors"><Trash2 size={14} /></button>
                </div>
              </div>

              <div className="flex justify-between text-sm mb-2">
                <span className="text-[var(--muted-foreground)]">Gasto: {formatCurrency(b.spent)}</span>
                <span className={`font-semibold ${b.status === 'exceeded' ? 'text-red-500' : b.status === 'warning' ? 'text-amber-500' : 'text-[var(--foreground)]'}`}>
                  {b.percentage}% de {formatCurrency(Number(b.limitAmount))}
                </span>
              </div>

              <div className="h-3 bg-[var(--muted)] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${b.status === 'exceeded' ? 'bg-red-500' : b.status === 'warning' ? 'bg-amber-400' : 'bg-[var(--primary)]'}`}
                  style={{ width: `${Math.min(b.percentage, 100)}%` }}
                />
              </div>

              {b.status !== 'ok' && (
                <p className={`text-xs mt-2 font-medium ${b.status === 'exceeded' ? 'text-red-500' : 'text-amber-500'}`}>
                  {b.status === 'exceeded' ? 'Limite ultrapassado!' : `Alerta: ${b.percentage}% do limite usado`}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {modal && (
        <BudgetModal
          key={editing?.id || 'new-budget'}
          open={modal}
          onClose={() => { setModal(false); setEditing(null) }}
          initial={editing}
          categories={categories}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover orçamento"
        message={`Tem certeza que deseja remover o orçamento de "${deleteTarget?.category?.name}"?`}
        onConfirm={async () => { await deleteBudget.mutateAsync(deleteTarget.id); toast.success('Orçamento removido'); setDeleteTarget(null) }}
        onClose={() => setDeleteTarget(null)}
        loading={deleteBudget.isPending}
        danger
      />
    </div>
  )
}
