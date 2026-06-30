import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, CheckCircle, Circle, Trash2, Landmark, X } from 'lucide-react'
import { toast } from 'sonner'
import api from '../lib/api'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { formatCurrency, formatDate, toApiDateTime, todayInputValue } from '../lib/utils'
import { useActiveAccounts } from '../hooks/useAccounts'
import { useCategories } from '../hooks/useCategories'

const inputCls = 'input-modern'

function LoanFormModal({ open, onClose, accounts, categories }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    name: '', lender: '', principal: '', interestRate: '0',
    numberOfPayments: 12, startDate: todayInputValue(),
    accountId: '', categoryId: '', notes: '',
  })

  if (!open) return null

  async function submit(e) {
    e.preventDefault()
    try {
      await api.post('/loans', {
        name: form.name,
        lender: form.lender || undefined,
        principal: parseFloat(form.principal),
        interestRate: parseFloat(form.interestRate) || 0,
        numberOfPayments: parseInt(form.numberOfPayments, 10),
        startDate: toApiDateTime(form.startDate),
        accountId: form.accountId || undefined,
        categoryId: form.categoryId || undefined,
        notes: form.notes || undefined,
      })
      toast.success('Empréstimo criado')
      qc.invalidateQueries({ queryKey: ['loans'] })
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao criar empréstimo')
    }
  }

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-md shadow-xl animate-slide-up max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Novo empréstimo</h2>
            <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]"><X size={16} /></button>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Nome</label>
              <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className={inputCls} placeholder="Ex: Financiamento carro" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Credor (opcional)</label>
              <input value={form.lender} onChange={e => setForm(p => ({ ...p, lender: e.target.value }))} className={inputCls} placeholder="Ex: Banco XYZ" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Valor principal</label>
                <input type="number" step="0.01" required value={form.principal} onChange={e => setForm(p => ({ ...p, principal: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Juros mensal (%)</label>
                <input type="number" step="0.01" min="0" value={form.interestRate} onChange={e => setForm(p => ({ ...p, interestRate: e.target.value }))} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Parcelas</label>
                <input type="number" min="1" max="360" required value={form.numberOfPayments} onChange={e => setForm(p => ({ ...p, numberOfPayments: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Início</label>
                <input type="date" required value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Conta de pagamento</label>
              <select value={form.accountId} onChange={e => setForm(p => ({ ...p, accountId: e.target.value }))} className={inputCls}>
                <option value="">Selecionar depois</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Categoria</label>
              <select value={form.categoryId} onChange={e => setForm(p => ({ ...p, categoryId: e.target.value }))} className={inputCls}>
                <option value="">Selecionar depois</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <button type="submit" className="btn-primary w-full">Criar empréstimo</button>
          </form>
        </div>
      </div>
    </Modal>
  )
}

export default function EmprestimosPage() {
  const [showForm, setShowForm] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  const qc = useQueryClient()
  const { data: accounts = [] } = useActiveAccounts()
  const { data: categories = [] } = useCategories('EXPENSE')

  const { data: loans = [], isLoading } = useQuery({
    queryKey: ['loans'],
    queryFn: () => api.get('/loans').then(r => r.data),
  })

  async function payPayment(paymentId) {
    try {
      await api.post(`/loans/payments/${paymentId}/pay`)
      toast.success('Pagamento registrado')
      qc.invalidateQueries({ queryKey: ['loans'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['accounts'] })
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao registrar pagamento')
    }
  }

  async function confirmDelete() {
    try {
      await api.delete(`/loans/${deleteId}`)
      toast.success('Empréstimo removido')
      qc.invalidateQueries({ queryKey: ['loans'] })
      setDeleteId(null)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao remover')
    }
  }

  const expenseCategories = categories.filter(c => c.type === 'EXPENSE')
  const activeLoans = loans.filter(l => l.status === 'ACTIVE')

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--foreground)]">Empréstimos</h1>
          <p className="text-sm text-[var(--muted-foreground)]">Financiamentos e dívidas com juros</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary"><Plus size={16} /> Novo</button>
      </div>

      {isLoading && <div className="skeleton h-40 rounded-xl" />}

      {!isLoading && activeLoans.length === 0 && (
        <div className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-10 text-center text-[var(--muted-foreground)]">
          <Landmark size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum empréstimo ativo</p>
        </div>
      )}

      <div className="space-y-4">
        {activeLoans.map(loan => {
          const nextPayment = loan.payments?.find(p => !p.isPaid)
          const progress = loan.numberOfPayments > 0 ? Math.round((loan.paidCount / loan.numberOfPayments) * 100) : 0
          return (
            <div key={loan.id} className="card-hover bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-bold text-[var(--foreground)]">{loan.name}</h3>
                  {loan.lender && <p className="text-xs text-[var(--muted-foreground)]">{loan.lender}</p>}
                  <p className="text-sm text-[var(--muted-foreground)] mt-1">
                    {formatCurrency(Number(loan.principal))} · {Number(loan.interestRate)}% a.m. · {loan.paidCount}/{loan.numberOfPayments} pagas
                  </p>
                </div>
                <button onClick={() => setDeleteId(loan.id)} className="p-2 rounded-xl hover:bg-red-500/10 text-[var(--muted-foreground)] hover:text-red-500">
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="progress-bar mb-3">
                <div className="bg-[var(--primary)]" style={{ width: `${progress}%` }} />
              </div>

              <div className="flex justify-between text-sm mb-4">
                <span className="text-[var(--muted-foreground)]">Pago: <strong className="text-[var(--foreground)]">{formatCurrency(loan.totalPaid)}</strong></span>
                <span className="text-[var(--muted-foreground)]">Restante: <strong className="text-red-500">{formatCurrency(loan.remaining)}</strong></span>
              </div>

              {nextPayment && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--muted)]/50 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">Próxima: parcela {nextPayment.paymentNumber}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">Vence {formatDate(nextPayment.dueDate)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-[var(--foreground)]">{formatCurrency(Number(nextPayment.amount))}</span>
                    <button
                      onClick={() => payPayment(nextPayment.id)}
                      disabled={!loan.accountId || !loan.categoryId}
                      title={!loan.accountId || !loan.categoryId ? 'Configure conta e categoria no empréstimo' : 'Registrar pagamento'}
                      className="btn-primary text-xs py-1.5 px-3 disabled:opacity-50"
                    >
                      Pagar
                    </button>
                  </div>
                </div>
              )}

              <details className="mt-4">
                <summary className="text-xs text-[var(--primary)] cursor-pointer font-semibold">Ver cronograma completo</summary>
                <div className="mt-3 space-y-1.5 max-h-48 overflow-y-auto">
                  {loan.payments?.map(p => (
                    <div key={p.id} className="flex items-center justify-between text-sm py-1.5 border-b border-[var(--border)] last:border-0">
                      <span className="flex items-center gap-2 text-[var(--muted-foreground)]">
                        {p.isPaid ? <CheckCircle size={14} className="text-emerald-500" /> : <Circle size={14} />}
                        {p.paymentNumber}. {formatDate(p.dueDate)}
                      </span>
                      <span className={p.isPaid ? 'text-emerald-600 font-medium' : 'text-[var(--foreground)]'}>
                        {formatCurrency(Number(p.amount))}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          )
        })}
      </div>

      <LoanFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        accounts={accounts.filter(a => a.type !== 'CREDIT_CARD')}
        categories={expenseCategories}
      />

      <ConfirmModal
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        title="Remover empréstimo?"
        message="O empréstimo será cancelado. Pagamentos já registrados permanecem nas transações."
      />
    </div>
  )
}
