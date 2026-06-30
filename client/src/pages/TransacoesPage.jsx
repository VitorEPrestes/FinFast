import { useState, useEffect, useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { Plus, Pencil, Trash2, Download, ArrowDownUp, Search, SlidersHorizontal, RotateCcw, X, CreditCard, ChevronLeft, ChevronRight, CalendarClock, TrendingUp, TrendingDown, Wallet, PiggyBank, SlidersVertical } from 'lucide-react'
import { toast } from 'sonner'
import { useTransactions, useCreateTransaction, useUpdateTransaction, useDeleteTransaction, useTransactionSummary } from '../hooks/useTransactions'
import { useSavingsBoxes } from '../hooks/useSavingsBoxes'
import { useCategories } from '../hooks/useCategories'
import { useAccounts, useUpdateAccount, useAdjustAccountBalance } from '../hooks/useAccounts'
import { formatCurrency, formatDate, toApiDateTime, toDateInputValue, todayInputValue } from '../lib/utils'
import { getPaymentMethodMeta } from '../lib/paymentMethods'
import { PaymentMethodIcon, PaymentMethodsModal } from '../components/PaymentMethodsManager'
import { useCreditCardStatements, useCreditCardStatementsByMonth } from '../hooks/useCreditCards'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { useDebounce } from '../hooks/useDebounce'

const MONTHS_PT = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

const EMPTY_FILTERS = { type: '', accountId: '', categoryId: '', isFuture: '', isPaid: '' }

function emptyTransactionForm() {
  return {
    type: 'EXPENSE',
    accountId: '',
    categoryId: '',
    amount: '',
    description: '',
    date: todayInputValue(),
    isFuture: false,
    isPaid: true,
    isTransfer: false,
    tags: '',
    notes: '',
    creditCardStatementId: '',
    savingsBoxId: '',
  }
}

function transactionToForm(tx) {
  return {
    type: tx.type,
    accountId: tx.accountId,
    categoryId: tx.categoryId,
    amount: String(Number(tx.amount)),
    description: tx.description || '',
    date: toDateInputValue(tx.date),
    isFuture: Boolean(tx.isFuture),
    isPaid: Boolean(tx.isPaid),
    isTransfer: Boolean(tx.isTransfer),
    tags: (tx.tags ?? []).join(', '),
    notes: tx.notes || '',
    currency: tx.currency || 'BRL',
    creditCardStatementId: tx.creditCardStatementId || '',
    savingsBoxId: tx.savingsBoxId || '',
  }
}

function FilterField({ label, isPanel, children }) {
  return (
    <label className={isPanel ? 'block' : 'sr-only'}>
      <span className={isPanel ? 'block text-xs font-medium mb-1 text-[var(--muted-foreground)]' : 'sr-only'}>{label}</span>
      {children}
    </label>
  )
}

function TransactionFilters({ filters, setFilters, accounts, categories, hasFilters, onClear, variant = 'inline' }) {
  const isPanel = variant === 'panel'
  const categoryOptions = filters.type ? categories.filter(c => c.type === filters.type) : categories
  const controlCls = "input-modern"
  const wrapperCls = isPanel ? 'grid grid-cols-1 gap-3' : 'hidden sm:flex flex-wrap gap-2 items-center'

  const statusFilter = filters.isFuture === 'true' ? 'future'
    : (filters.isFuture === 'false' && filters.isPaid === 'false') ? 'pending'
    : filters.isFuture === 'false' ? 'active'
    : ''

  function setStatus(val) {
    if (val === 'future') setFilters(p => ({ ...p, isFuture: 'true', isPaid: '' }))
    else if (val === 'pending') setFilters(p => ({ ...p, isFuture: 'false', isPaid: 'false' }))
    else if (val === 'active') setFilters(p => ({ ...p, isFuture: 'false', isPaid: '' }))
    else setFilters(p => ({ ...p, isFuture: '', isPaid: '' }))
  }

  function setType(type) {
    setFilters(p => ({ ...p, type, categoryId: '' }))
  }

  return (
    <div className={wrapperCls}>
      <FilterField label="Tipo" isPanel={isPanel}>
        <select value={filters.type} onChange={e => setType(e.target.value)} aria-label="Tipo" className={controlCls}>
          <option value="">Todos os tipos</option>
          <option value="INCOME">Receitas</option>
          <option value="EXPENSE">Despesas</option>
        </select>
      </FilterField>

      <FilterField label="Carteira ou cartao" isPanel={isPanel}>
        <select value={filters.accountId} onChange={e => setFilters(p => ({ ...p, accountId: e.target.value }))} aria-label="Carteira ou cartao" className={controlCls}>
          <option value="">Todas as carteiras</option>
          {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </FilterField>

      <FilterField label="Categoria" isPanel={isPanel}>
        <select value={filters.categoryId} onChange={e => setFilters(p => ({ ...p, categoryId: e.target.value }))} aria-label="Categoria" className={controlCls}>
          <option value="">Todas as categorias</option>
          {categoryOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </FilterField>

      <FilterField label="Status" isPanel={isPanel}>
        <select value={statusFilter} onChange={e => setStatus(e.target.value)} aria-label="Status" className={controlCls}>
          <option value="">Todos os status</option>
          <option value="active">Pagas e pendentes</option>
          <option value="pending">Somente pendentes</option>
          <option value="future">Futuras</option>
        </select>
      </FilterField>

      {hasFilters && (
        <button type="button" onClick={onClear} className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors ${isPanel ? 'w-full px-3 py-2' : 'px-3 py-2'}`}>
          <RotateCcw size={14} /> Limpar filtros
        </button>
      )}
    </div>
  )
}

function AdjustBalanceModal({ account, onClose }) {
  const updateAccount = useUpdateAccount()
  const currentBalance = parseFloat(Number(account.balance ?? account.initialBalance ?? 0).toFixed(2))
  const txNet = currentBalance - parseFloat(Number(account.initialBalance ?? 0).toFixed(2))
  const [value, setValue] = useState(String(currentBalance))

  async function save(e) {
    e.preventDefault()
    const desired = parseFloat(value || '0')
    const newInitialBalance = desired - txNet
    try {
      await updateAccount.mutateAsync({ id: account.id, initialBalance: newInitialBalance })
      toast.success('Saldo atualizado!')
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao atualizar saldo')
    }
  }

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
          <div className="flex items-start justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-[var(--foreground)]">Ajustar saldo</h2>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{account.name}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar" className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
              <X size={18} />
            </button>
          </div>

          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[var(--muted-foreground)]">
                Qual o saldo real desta conta agora? (R$)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={value}
                onChange={e => setValue(e.target.value)}
                autoFocus
                className="input-modern text-lg font-semibold"
                placeholder="0,00"
              />
              <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                Saldo calculado no app:{' '}
                <span className={`font-semibold ${currentBalance < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>
                  {formatCurrency(currentBalance)}
                </span>
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Digite o valor correto e o sistema se ajusta automaticamente.
              </p>
            </div>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
                Cancelar
              </button>
              <button type="submit" disabled={updateAccount.isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
                {updateAccount.isPending ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Modal>
  )
}

function PaymentMethodsStrip({ accounts, selectedAccountId, onSelectAccount, onManage, onAdjustBalance }) {
  const visibleAccounts = accounts.slice(0, 4)

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Carteiras e cartoes</h2>
        </div>
        <button type="button" onClick={onManage} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
          <CreditCard size={15} /> Gerenciar
        </button>
      </div>

      {accounts.length === 0 ? (
        <button type="button" onClick={onManage} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] px-4 py-5 text-sm text-[var(--muted-foreground)] hover:border-[var(--primary)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors">
          <Plus size={15} /> Adicionar carteira ou cartao
        </button>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {visibleAccounts.map(account => {
            const meta = getPaymentMethodMeta(account.type)
            const isSelected = selectedAccountId === account.id

            return (
              <div
                key={account.id}
                className={`group relative min-w-0 rounded-xl border p-3 transition-colors ${isSelected ? 'border-[var(--primary)] bg-[var(--primary)]/5' : 'border-[var(--border)] hover:bg-[var(--muted)]'}`}
              >
                {account.type !== 'CREDIT_CARD' && (
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); onAdjustBalance(account) }}
                    aria-label={`Ajustar saldo de ${account.name}`}
                    title="Ajustar saldo"
                    className="absolute top-2 right-2 p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-all z-10"
                  >
                    <SlidersVertical size={12} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectAccount(account.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-center gap-3">
                    <PaymentMethodIcon type={account.type} className="h-8 w-8" />
                    <div className="min-w-0 pr-5">
                      <p className="truncate text-sm font-semibold text-[var(--foreground)]">{account.name}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">{meta.short}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-foreground)]">{account.type === 'CREDIT_CARD' ? 'Disponivel' : 'Saldo'}</span>
                    <span className={`font-semibold ${Number(account.availableLimit ?? account.balance ?? 0) < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>
                      {formatCurrency(Number(account.type === 'CREDIT_CARD' ? account.availableLimit ?? 0 : account.balance ?? account.initialBalance ?? 0))}
                    </span>
                  </div>
                  {account.type === 'CREDIT_CARD' && (
                    <div className="mt-2">
                      <div className="mb-1 flex justify-between text-[11px] text-[var(--muted-foreground)]">
                        <span>Fatura {formatCurrency(Number(account.currentStatementBalance ?? account.currentStatementAmount ?? 0))}</span>
                        <span>{Number(account.creditUsagePercent ?? 0)}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--muted)] overflow-hidden">
                        <div className={`h-full rounded-full ${account.overLimit ? 'bg-red-500' : 'bg-[var(--primary)]'}`} style={{ width: `${Math.min(Number(account.creditUsagePercent ?? 0), 100)}%` }} />
                      </div>
                    </div>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function TransactionModal({ open, onClose, initial, accounts, categories, savingsBoxes = [], onManageMethods }) {
  const create = useCreateTransaction()
  const update = useUpdateTransaction()
  const [form, setForm] = useState(() => initial || emptyTransactionForm())
  const selectedAccount = accounts.find(account => account.id === form.accountId)
  const { data: statements = [] } = useCreditCardStatements(
    selectedAccount?.type === 'CREDIT_CARD' && form.type === 'EXPENSE' ? form.accountId : null
  )

  useEffect(() => {
    if (!open) return
    function handleEsc(e) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  useEffect(() => {
    if (selectedAccount?.type === 'CREDIT_CARD' && form.type === 'EXPENSE' && !form.isFuture && !form.isPaid) {
      setForm(p => ({ ...p, isPaid: true }))
    }
  }, [selectedAccount?.type, form.type])

  if (!open) return null

  const cats = categories.filter(c => c.type === form.type)
  const status = form.isFuture ? 'future' : form.isPaid ? 'paid' : 'pending'
  const amount = parseFloat(form.amount || 0)
  const projectedDebt = selectedAccount?.type === 'CREDIT_CARD'
    ? Math.max(Number(selectedAccount.totalDebt ?? 0) + (form.type === 'EXPENSE' ? amount : -amount), 0)
    : 0
  const projectedAvailableLimit = selectedAccount?.type === 'CREDIT_CARD'
    ? Number(selectedAccount.creditLimit ?? 0) - projectedDebt
    : 0

  function setType(type) {
    setForm(p => ({ ...p, type, categoryId: '', creditCardStatementId: '' }))
  }

  function setStatus(nextStatus) {
    if (nextStatus === 'future') {
      setForm(p => ({ ...p, isFuture: true, isPaid: false, creditCardStatementId: '' }))
    } else if (nextStatus === 'pending') {
      setForm(p => ({ ...p, isFuture: false, isPaid: false }))
    } else {
      setForm(p => ({ ...p, isFuture: false, isPaid: true }))
    }
  }

  async function submit(e) {
    e.preventDefault()
    const parsedAmount = parseFloat(form.amount)
    if (!parsedAmount || parsedAmount <= 0) return toast.error('Valor deve ser maior que zero')
    if (!form.accountId) return toast.error('Selecione uma forma de pagamento')
    if (!form.categoryId) return toast.error('Selecione uma categoria')
    try {
      const payload = {
        accountId: form.accountId,
        categoryId: form.categoryId,
        type: form.type,
        amount: parsedAmount,
        description: form.description,
        notes: form.notes,
        date: toApiDateTime(form.date),
        tags: form.tags ? form.tags.split(',').map(t => t.trim()) : [],
        currency: form.currency || 'BRL',
        isFuture: form.isFuture,
        isPaid: form.isFuture ? false : form.isPaid,
        isTransfer: form.isTransfer,
        ...(form.creditCardStatementId ? { creditCardStatementId: form.creditCardStatementId } : {}),
        savingsBoxId: form.savingsBoxId || null,
      }
      if (initial?.id) await update.mutateAsync({ ...payload, id: initial.id })
      else await create.mutateAsync(payload)
      toast.success(initial ? 'Transacao atualizada' : 'Transacao criada')
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao salvar')
    }
  }

  const inputCls = "input-modern"

  return (
    <Modal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-2xl shadow-xl max-h-[90vh] overflow-y-auto animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">{initial ? 'Editar transacao' : 'Nova transacao'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" title="Fechar" className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--muted)] p-1">
            {['EXPENSE', 'INCOME'].map(t => (
              <button type="button" key={t} onClick={() => setType(t)}
                className={`py-2.5 rounded-xl text-sm font-semibold transition-colors ${form.type === t ? (t === 'EXPENSE' ? 'bg-red-500 text-white shadow-sm' : 'bg-green-500 text-white shadow-sm') : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}>
                {t === 'EXPENSE' ? 'Despesa' : 'Receita'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Descricao</label>
              <input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className={inputCls} placeholder="Ex: Mercado, salario, farmacia" />
            </div>

            <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Valor (R$)</label>
            <input type="number" inputMode="decimal" step="0.01" required value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} className={inputCls} placeholder="0,00" />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Data</label>
              <input type="date" required value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} className={inputCls} />
            </div>

            <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[var(--muted-foreground)]">Carteira ou cartao</label>
              <button type="button" onClick={onManageMethods} className="text-xs text-[var(--primary)] hover:underline">Gerenciar</button>
            </div>
            <select required value={form.accountId} onChange={e => setForm(p => ({ ...p, accountId: e.target.value, creditCardStatementId: '' }))} className={inputCls}>
              <option value="">Selecione onde aconteceu...</option>
              {accounts.map(a => {
                const meta = getPaymentMethodMeta(a.type)
                return <option key={a.id} value={a.id}>{a.name} - {meta.short}</option>
              })}
            </select>
            {accounts.length === 0 && (
              <button type="button" onClick={onManageMethods} className="mt-2 w-full rounded-xl border border-dashed border-[var(--border)] px-3 py-2 text-sm text-[var(--muted-foreground)] hover:border-[var(--primary)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors">
                Adicionar carteira ou cartao
              </button>
            )}
            {selectedAccount?.type === 'CREDIT_CARD' && (
              <div className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--muted)] p-3 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-[var(--muted-foreground)]">Fatura atual</span>
                  <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(selectedAccount.currentStatementBalance ?? selectedAccount.currentStatementAmount ?? 0))}</span>
                </div>
                <div className="mt-1 flex justify-between gap-3">
                  <span className="text-[var(--muted-foreground)]">Divida total</span>
                  <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(selectedAccount.totalDebt ?? 0))}</span>
                </div>
                <div className="mt-1 flex justify-between gap-3">
                  <span className="text-[var(--muted-foreground)]">Disponivel apos lancamento</span>
                  <span className={`font-semibold ${projectedAvailableLimit < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>{formatCurrency(projectedAvailableLimit)}</span>
                </div>
                <div className="mt-1 flex justify-between gap-3 text-[var(--muted-foreground)]">
                  <span>Fecha {formatDate(selectedAccount.statementClosesAt)}</span>
                  <span>Vence {formatDate(selectedAccount.statementDueAt)}</span>
                </div>
              </div>
            )}
            {selectedAccount?.type === 'CREDIT_CARD' && form.type === 'EXPENSE' && !form.isFuture && (
              <div className="mt-2">
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Fatura</label>
                <select
                  value={form.creditCardStatementId}
                  onChange={e => setForm(p => ({ ...p, creditCardStatementId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">Automatico (baseado na data)</option>
                  {statements.map(s => (
                    <option key={s.id} value={s.id}>
                      {formatDate(s.cycleStart)} ate {formatDate(s.closingDate)} · vence {formatDate(s.dueDate)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            </div>

            <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Categoria</label>
            <select required value={form.categoryId} onChange={e => setForm(p => ({ ...p, categoryId: e.target.value }))} className={inputCls}>
              <option value="">Selecione...</option>
              {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Status</span>
              {selectedAccount?.type === 'CREDIT_CARD' && form.type === 'EXPENSE' ? (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'paid', label: 'Na fatura' },
                    { value: 'future', label: 'Futuro' },
                  ].map(item => (
                    <button
                      type="button"
                      key={item.value}
                      onClick={() => setStatus(item.value)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${status === item.value ? 'border-[var(--primary)] bg-[var(--primary)] text-white' : 'border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]'}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'paid', label: form.type === 'INCOME' ? 'Recebido' : 'Pago' },
                    { value: 'pending', label: form.type === 'INCOME' ? 'A receber' : 'Pendente' },
                    { value: 'future', label: 'Futuro' },
                  ].map(item => (
                    <button
                      type="button"
                      key={item.value}
                      onClick={() => setStatus(item.value)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${status === item.value ? 'border-[var(--primary)] bg-[var(--primary)] text-white' : 'border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]'}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 hover:bg-[var(--muted)] transition-colors">
            <input
              type="checkbox"
              checked={form.isTransfer}
              onChange={e => setForm(p => ({ ...p, isTransfer: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded accent-[var(--primary)]"
            />
            <div>
              <p className="text-sm font-medium text-[var(--foreground)]">Transferencia entre contas</p>
              <p className="text-xs text-[var(--muted-foreground)]">Nao conta como receita ou despesa nos totais e relatorios</p>
            </div>
          </label>

          {savingsBoxes.length > 0 && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3">
              <label className="flex items-center gap-2 text-xs font-medium mb-2 text-[var(--muted-foreground)]">
                <PiggyBank size={13} /> Guardar na caixinha (opcional)
              </label>
              <select
                value={form.savingsBoxId}
                onChange={e => setForm(p => ({ ...p, savingsBoxId: e.target.value }))}
                className={inputCls}
              >
                <option value="">Nenhuma</option>
                {savingsBoxes.map(b => (
                  <option key={b.id} value={b.id}>{b.icon ? `${b.icon} ` : ''}{b.name}{b.provider ? ` (${b.provider})` : ''}</option>
                ))}
              </select>
              {form.savingsBoxId && (
                <p className="text-[11px] text-[var(--muted-foreground)] mt-1.5">
                  {form.type === 'EXPENSE' ? 'Despesa contará como depósito' : 'Receita contará como retirada'} nessa caixinha.
                </p>
              )}
            </div>
          )}

          <details className="rounded-xl border border-[var(--border)] bg-[var(--background)]">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-[var(--foreground)]">Mais detalhes</summary>
            <div className="space-y-3 border-t border-[var(--border)] p-4">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Tags</label>
                <input value={form.tags} onChange={e => setForm(p => ({ ...p, tags: e.target.value }))} className={inputCls} placeholder="alimentacao, mercado" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Observacoes</label>
                <textarea rows={3} value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className={inputCls} placeholder="Opcional" />
              </div>
            </div>
          </details>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">Cancelar</button>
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

const STATEMENT_STATUS_MAP = {
  OPEN: { label: 'Em aberto', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
  CLOSED: { label: 'Fechada', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  OVERDUE: { label: 'Vencida', cls: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' },
  PAID: { label: 'Paga', cls: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300' },
}

function QuickBalanceModal({ accounts, onClose, selectedMonth, totalInitialBalance, onShowPending }) {
  const adjustBalance = useAdjustAccountBalance()
  const nonCC = accounts.filter(a => a.type !== 'CREDIT_CARD' && a.isActive)

  // Same query as MonthSummaryPanel so the value always matches the panel display
  const { year, month } = selectedMonth
  const mm = String(month).padStart(2, '0')
  const lastDay = new Date(year, month, 0).getDate()
  const startDate = `${year}-${mm}-01T00:00:00.000Z`
  const endDate   = `${year}-${mm}-${String(lastDay).padStart(2, '0')}T23:59:59.999Z`
  const { data: summary } = useTransactionSummary({ startDate, endDate, includeFuture: 'true' })

  const carryOver = summary?.carryOver ?? 0
  const confirmedMonthNet = (summary?.adjustedIncome ?? summary?.totalIncome ?? 0)
                          - (summary?.adjustedExpenses ?? summary?.totalExpenses ?? 0)
  const pendingNet = (summary?.pendingIncome ?? 0) - (summary?.pendingExpenses ?? 0)
  const currentSaldo = parseFloat((totalInitialBalance + carryOver + confirmedMonthNet).toFixed(2))

  const [value, setValue] = useState(() => String(currentSaldo))

  // Default to the CHECKING account with the highest balance; fall back to first non-CC
  const defaultAccount = nonCC
    .slice()
    .sort((a, b) => Number(b.balance ?? b.initialBalance ?? 0) - Number(a.balance ?? a.initialBalance ?? 0))
    .find(a => a.type === 'CHECKING') ?? nonCC[0]
  const [selectedId, setSelectedId] = useState(defaultAccount?.id ?? '')
  const selectedAccount = nonCC.find(a => a.id === selectedId)

  const desiredTotal = parseFloat(value || '0')
  const delta = parseFloat((desiredTotal - currentSaldo).toFixed(2))
  const previewBalance = selectedAccount
    ? parseFloat((Number(selectedAccount.balance ?? selectedAccount.initialBalance ?? 0) + delta).toFixed(2))
    : 0

  async function save(e) {
    e.preventDefault()
    if (!selectedAccount) return
    // Ajusta o saldo via transação de correção em vez de alterar initialBalance
    const newAccountBalance = parseFloat(
      (Number(selectedAccount.balance ?? selectedAccount.initialBalance ?? 0) + delta).toFixed(2)
    )
    try {
      await adjustBalance.mutateAsync({ id: selectedAccount.id, desiredBalance: newAccountBalance })
      toast.success('Saldo atualizado!')
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao atualizar saldo')
    }
  }

  if (nonCC.length === 0) return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up text-center" onClick={e => e.stopPropagation()}>
          <p className="text-sm text-[var(--muted-foreground)]">Nenhuma carteira disponível para ajuste.</p>
          <button onClick={onClose} className="mt-4 px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm">Fechar</button>
        </div>
      </div>
    </Modal>
  )

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
          <div className="flex items-start justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-[var(--foreground)]">Corrigir saldo</h2>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">Informe quanto você tem no total agora</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar" className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
              <X size={18} />
            </button>
          </div>

          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[var(--muted-foreground)]">
                Saldo real agora (total de todas as carteiras) (R$)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={value}
                onChange={e => setValue(e.target.value)}
                autoFocus
                className="input-modern text-lg font-semibold"
                placeholder="0,00"
              />
              <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                Saldo no app:{' '}
                <span className={`font-semibold ${currentSaldo < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>
                  {formatCurrency(currentSaldo)}
                </span>
              </p>
              {pendingNet > 0 && (
                <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40 p-3 space-y-2">
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    {formatCurrency(pendingNet)} vem de receitas pendentes que ainda não chegaram.
                    Zerar o saldo com ajuste vai deixar uma conta negativa.
                  </p>
                  {onShowPending && (
                    <button
                      type="button"
                      onClick={onShowPending}
                      className="text-xs font-semibold text-amber-700 dark:text-amber-300 underline hover:no-underline"
                    >
                      Ver transações pendentes →
                    </button>
                  )}
                </div>
              )}
            </div>

            {nonCC.length > 1 && (
              <div>
                <label className="block text-xs font-medium mb-1.5 text-[var(--muted-foreground)]">Aplicar ajuste em</label>
                <select
                  value={selectedId}
                  onChange={e => setSelectedId(e.target.value)}
                  className="input-modern"
                >
                  {nonCC.map(a => (
                    <option key={a.id} value={a.id}>{a.name} — {formatCurrency(Number(a.balance ?? a.initialBalance ?? 0))}</option>
                  ))}
                </select>
              </div>
            )}

            {delta !== 0 && selectedAccount && (
              <div className="rounded-xl bg-[var(--muted)] p-3 text-xs space-y-1">
                <div className="flex justify-between text-[var(--muted-foreground)]">
                  <span>Saldo de {selectedAccount.name} após ajuste</span>
                  <span className={`font-semibold ${previewBalance < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>
                    {formatCurrency(previewBalance)}
                  </span>
                </div>
                {previewBalance < 0 && (
                  <p className="text-amber-500">
                    Ficará negativo por transações pendentes. Confirme-as para normalizar.
                  </p>
                )}
              </div>
            )}

            <p className="text-xs text-[var(--muted-foreground)]">
              Ajuste sem criar transações. Os gastos do mês não são alterados.
            </p>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
                Cancelar
              </button>
              <button type="submit" disabled={updateAccount.isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
                {updateAccount.isPending ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Modal>
  )
}

function MonthSummaryPanel({ selectedMonth, currency, onAdjustBalance, totalInitialBalance = 0 }) {
  const { year, month } = selectedMonth
  const mm = String(month).padStart(2, '0')
  const lastDay = new Date(year, month, 0).getDate()
  const startDate = `${year}-${mm}-01T00:00:00.000Z`
  const endDate = `${year}-${mm}-${String(lastDay).padStart(2, '0')}T23:59:59.999Z`

  const { data: summary } = useTransactionSummary({ startDate, endDate, includeFuture: 'true' })
  const { data: statements = [] } = useCreditCardStatementsByMonth(year, month)

  const totalIncome = (summary?.totalIncome ?? 0) + (summary?.plannedIncome ?? 0)
  const totalExpenses = (summary?.totalExpenses ?? 0) + (summary?.plannedExpenses ?? 0)
  const monthNet = totalIncome - totalExpenses
  const carryOver = summary?.carryOver ?? 0
  // Usa adjustedIncome/adjustedExpenses (inclui transações de correção de saldo) para o saldo cumulativo
  // totalIncome/totalExpenses (sem ajustes) continuam sendo exibidos em Receitas/Despesas
  const confirmedMonthNet = (summary?.adjustedIncome ?? summary?.totalIncome ?? 0)
                          - (summary?.adjustedExpenses ?? summary?.totalExpenses ?? 0)
  const cumulativeBalance = parseFloat((totalInitialBalance + carryOver + confirmedMonthNet).toFixed(2))

  return (
    <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 space-y-4">
      {/* Stat row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <TrendingUp size={12} className="text-green-500" /> Receitas
          </div>
          <p className="text-base font-bold text-green-600">{formatCurrency(totalIncome, currency)}</p>
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <TrendingDown size={12} className="text-red-500" /> Despesas
          </div>
          <p className="text-base font-bold text-red-500">{formatCurrency(totalExpenses, currency)}</p>
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <Wallet size={12} className="text-[var(--primary)]" /> Saldo
          </div>
          {onAdjustBalance ? (
            <button
              type="button"
              onClick={onAdjustBalance}
              aria-label="Ajustar saldo"
              title="Clique para ajustar o saldo real"
              className={`group flex items-center gap-1.5 text-base font-bold text-left ${cumulativeBalance >= 0 ? 'text-green-600' : 'text-red-500'}`}
            >
              {formatCurrency(cumulativeBalance, currency)}
              <Pencil size={12} className="opacity-40 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          ) : (
            <p className={`text-base font-bold ${cumulativeBalance >= 0 ? 'text-green-600' : 'text-red-500'}`}>
              {formatCurrency(cumulativeBalance, currency)}
            </p>
          )}
          {carryOver !== 0 && (
            <p className="text-xs text-[var(--muted-foreground)]">
              este mês: {monthNet >= 0 ? '+' : ''}{formatCurrency(monthNet, currency)}
            </p>
          )}
        </div>
      </div>

      {/* Credit card statements */}
      {statements.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[var(--muted-foreground)] mb-2 uppercase tracking-wide">
            Faturas de {MONTHS_PT[month - 1]}
          </p>
          <div className="space-y-2">
            {statements.map(s => {
              const statusMeta = STATEMENT_STATUS_MAP[s.status] ?? STATEMENT_STATUS_MAP.OPEN
              return (
                <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 px-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreditCard size={15} className="text-[var(--muted-foreground)] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--foreground)] truncate">{s.account?.name}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Fecha {new Date(s.closingDate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        {' · '}Vence {new Date(s.dueDate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusMeta.cls}`}>{statusMeta.label}</span>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${s.balanceDue > 0 ? 'text-red-500' : 'text-green-600'}`}>
                        {formatCurrency(Number(s.balanceDue), currency)}
                      </p>
                      {s.totalAmount !== s.balanceDue && (
                        <p className="text-xs text-[var(--muted-foreground)]">de {formatCurrency(Number(s.totalAmount), currency)}</p>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function getCurrentMonthState() {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export default function TransacoesPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore(s => s.user)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [filters, setFilters] = useState(() => ({
    type: searchParams.get('type') || '',
    accountId: searchParams.get('accountId') || '',
    categoryId: searchParams.get('categoryId') || '',
    isFuture: searchParams.get('isFuture') || '',
    isPaid: searchParams.get('isPaid') || '',
  }))
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [paymentMethodsOpen, setPaymentMethodsOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const y = parseInt(searchParams.get('year'))
    const m = parseInt(searchParams.get('month'))
    if (y && m && m >= 1 && m <= 12) return { year: y, month: m }
    return getCurrentMonthState()
  })

  // Lê state passado pelo Dashboard (categoria drill-down, mês específico ou abrir modal)
  useEffect(() => {
    if (!location.state) return
    if (location.state.year && location.state.month) {
      setSelectedMonth({ year: location.state.year, month: location.state.month })
    }
    if (location.state.categoryId) {
      setFilters(p => ({ ...p, categoryId: location.state.categoryId }))
    }
    if (location.state.openNew) {
      setEditing(null)
      setModal(true)
    }
  }, [location.state])

  // Sync filter state to URL params
  useEffect(() => {
    const params = {}
    if (filters.type) params.type = filters.type
    if (filters.accountId) params.accountId = filters.accountId
    if (filters.categoryId) params.categoryId = filters.categoryId
    if (filters.isFuture) params.isFuture = filters.isFuture
    if (filters.isPaid) params.isPaid = filters.isPaid
    const cur = getCurrentMonthState()
    if (selectedMonth.year !== cur.year || selectedMonth.month !== cur.month) {
      params.year = selectedMonth.year
      params.month = selectedMonth.month
    }
    setSearchParams(params, { replace: true })
  }, [filters, selectedMonth])

  const now = new Date()
  const isFutureMonth = selectedMonth.year > now.getFullYear() ||
    (selectedMonth.year === now.getFullYear() && selectedMonth.month > now.getMonth() + 1)

  function goToPrevMonth() {
    setSelectedMonth(p => p.month === 1 ? { year: p.year - 1, month: 12 } : { ...p, month: p.month - 1 })
  }

  function goToNextMonth() {
    setSelectedMonth(p => p.month === 12 ? { year: p.year + 1, month: 1 } : { ...p, month: p.month + 1 })
  }

  const apiFilters = useMemo(() => {
    const { year, month } = selectedMonth
    const mm = String(month).padStart(2, '0')
    const firstDay = `${year}-${mm}-01`
    const lastDate = new Date(year, month, 0).getDate()
    const lastDay = `${year}-${mm}-${String(lastDate).padStart(2, '0')}`
    const next = {
      startDate: toApiDateTime(firstDay),
      endDate: toApiDateTime(lastDay, true),
    }
    if (filters.type) next.type = filters.type
    if (filters.accountId) next.accountId = filters.accountId
    if (filters.categoryId) next.categoryId = filters.categoryId
    if (filters.isFuture) next.isFuture = filters.isFuture
    if (filters.isPaid) next.isPaid = filters.isPaid
    return next
  }, [filters, selectedMonth])

  useEffect(() => { setPage(1) }, [apiFilters, search])

  const { data, isLoading } = useTransactions(apiFilters, page)
  const { data: accounts = [] } = useAccounts()
  const { data: categories = [] } = useCategories()
  const { data: savingsBoxes = [] } = useSavingsBoxes()
  const deleteTransaction = useDeleteTransaction()
  const totalInitialBalance = parseFloat(
    accounts
      .filter(a => a.type !== 'CREDIT_CARD' && a.isActive)
      .reduce((sum, a) => sum + Number(a.initialBalance ?? 0), 0)
      .toFixed(2)
  )
  const hasFilters = Object.values(filters).some(Boolean)
  const hasSearch = Boolean(search.trim())
  const hasAnyConstraint = hasFilters || hasSearch
  const csvParams = new URLSearchParams({ ...apiFilters, ...(hasSearch ? { q: search.trim() } : {}) })
  const csvUrl = `/api/export/csv${csvParams.toString() ? `?${csvParams}` : ''}`

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [adjustTarget, setAdjustTarget] = useState(null)
  const [quickBalanceOpen, setQuickBalanceOpen] = useState(false)

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteTransaction.mutateAsync(deleteTarget)
    toast.success('Transacao removida')
    setDeleteTarget(null)
  }

  function openEdit(tx) {
    setEditing({
      id: tx.id,
      ...transactionToForm(tx),
    })
    setModal(true)
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS)
    setSelectedMonth(getCurrentMonthState())
  }

  function clearAllConstraints() {
    setSearch('')
    clearFilters()
  }

  function toggleAccountFilter(accountId) {
    setFilters(p => ({ ...p, accountId: p.accountId === accountId ? '' : accountId }))
  }

  const debouncedSearch = useDebounce(search, 300)
  const transactions = useMemo(() => {
    return (data?.transactions ?? []).filter(tx => {
      if (!debouncedSearch) return true
      const q = debouncedSearch.toLowerCase()
      return (tx.description?.toLowerCase().includes(q)) ||
             (tx.category?.name?.toLowerCase().includes(q)) ||
             (tx.account?.name?.toLowerCase().includes(q))
    })
  }, [data?.transactions, debouncedSearch])

  return (
    <div className="space-y-5">
      <PaymentMethodsStrip
        accounts={accounts}
        selectedAccountId={filters.accountId}
        onSelectAccount={toggleAccountFilter}
        onManage={() => setPaymentMethodsOpen(true)}
        onAdjustBalance={setAdjustTarget}
      />

      {/* Month navigator */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={goToPrevMonth}
            aria-label="Mês anterior"
            title="Mês anterior"
            className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-[140px] text-center text-sm font-semibold text-[var(--foreground)] capitalize select-none">
            {MONTHS_PT[selectedMonth.month - 1]}/{selectedMonth.year}
          </span>
          <button
            type="button"
            onClick={goToNextMonth}
            aria-label="Próximo mês"
            title="Próximo mês"
            className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
          >
            <ChevronRight size={18} />
          </button>
        </div>
        {isFutureMonth ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            <CalendarClock size={13} /> Gastos planejados
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setSelectedMonth(getCurrentMonthState())}
            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:underline transition-colors"
          >
            Hoje
          </button>
        )}
      </div>

      {/* Monthly summary */}
      <MonthSummaryPanel
        selectedMonth={selectedMonth}
        currency={user?.preferredCurrency || 'BRL'}
        onAdjustBalance={() => setQuickBalanceOpen(true)}
        totalInitialBalance={totalInitialBalance}
      />

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:w-auto">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar..."
              className="w-full sm:w-48 pl-8 pr-9 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] sm:focus:w-56 transition-all"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpar busca"
                title="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <TransactionFilters
            filters={filters}
            setFilters={setFilters}
            accounts={accounts}
            categories={categories}
            hasFilters={hasFilters}
            onClear={clearFilters}
          />
        </div>

        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="sm:hidden flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
          >
            <SlidersHorizontal size={15} /> Filtros
          </button>
          <a href={csvUrl} className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors" title="Exportar CSV com filtros atuais">
            <Download size={15} /> CSV
          </a>
          <button onClick={() => { setEditing(null); setModal(true) }}
            className="btn-primary text-sm">
            <Plus size={15} /> Nova transação
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
        <span>
          {hasSearch
            ? `${transactions.length} na pagina · ${data?.total ?? 0} no total`
            : `${data?.total ?? 0} ${(data?.total ?? 0) === 1 ? 'transacao' : 'transacoes'}`}
          {hasAnyConstraint && ' com filtros ativos'}
        </span>
        {hasAnyConstraint && (
          <button type="button" onClick={clearAllConstraints} className="inline-flex items-center gap-1.5 text-[var(--primary)] hover:underline">
            <RotateCcw size={13} /> Limpar tudo
          </button>
        )}
      </div>

      {filtersOpen && (
        <Modal>
        <div className="fixed inset-0 z-50 sm:hidden">
          <div className="absolute inset-0 bg-black/40 modal-backdrop" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl animate-slide-up">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--foreground)]">Filtros</h2>
              <button type="button" onClick={() => setFiltersOpen(false)} aria-label="Fechar filtros" title="Fechar filtros" className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
                <X size={18} />
              </button>
            </div>
            <TransactionFilters
              variant="panel"
              filters={filters}
              setFilters={setFilters}
              accounts={accounts}
              categories={categories}
              hasFilters={hasFilters}
              onClear={clearFilters}
            />
            <button type="button" onClick={() => setFiltersOpen(false)} className="mt-4 w-full py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 transition-opacity">
              Aplicar filtros
            </button>
          </div>
        </div>
        </Modal>
      )}

      {/* Table */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
        {isLoading ? (
          <div className="space-y-0">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-4 border-b border-[var(--border)]">
                <div className="skeleton h-4 w-20 rounded" />
                <div className="skeleton h-4 w-32 rounded flex-1" />
                <div className="skeleton h-4 w-16 rounded" />
                <div className="skeleton h-4 w-20 rounded" />
              </div>
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center text-[var(--muted-foreground)]">
            <ArrowDownUp size={36} className="mx-auto mb-3 opacity-30" />
            <p className="text-base font-medium">Nenhuma transacao encontrada</p>
            <p className="text-sm mt-1">Adicione sua primeira transacao para comecar</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                    {['Data', 'Descricao', 'Categoria', 'Carteira/cartao', 'Valor', 'Status', ''].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions.map(tx => (
                    <tr key={tx.id} className="border-b border-[var(--border)] hover:bg-[var(--muted)]/50 transition-colors">
                      <td className="px-4 py-3 text-sm text-[var(--muted-foreground)] whitespace-nowrap">{formatDate(tx.date)}</td>
                      <td className="px-4 py-3 text-sm text-[var(--foreground)]">
                        <div className="flex flex-col gap-0.5">
                          <span>{tx.description || tx.category?.name}</span>
                          {tx.savingsBox && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                              <PiggyBank size={10} /> {tx.savingsBox.name}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-xs px-2 py-1 rounded-full bg-[var(--muted)]">
                          <span className="w-2 h-2 rounded-full" style={{ background: tx.category?.color }} />
                          {tx.category?.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--muted-foreground)]">{tx.account?.name}</td>
                      <td className={`px-4 py-3 text-sm font-semibold whitespace-nowrap ${tx.type === 'INCOME' ? 'text-green-600' : 'text-red-500'}`}>
                        {tx.type === 'INCOME' ? '+' : '-'}{formatCurrency(Number(tx.amount))}
                      </td>
                      <td className="px-4 py-3">
                        {tx.isAdjustment ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">Ajuste</span>
                        ) : tx.isTransfer ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">Transferencia</span>
                        ) : tx.isFuture ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">Futuro</span>
                        ) : tx.isPaid ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
                            {tx.type === 'INCOME' ? 'Recebido' : tx.account?.type === 'CREDIT_CARD' ? 'Na fatura' : 'Pago'}
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                            {tx.type === 'INCOME' ? 'A receber' : 'Pendente'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(tx)} aria-label={`Editar ${tx.description || tx.category?.name || 'transacao'}`} title="Editar" className="p-1.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"><Pencil size={14} /></button>
                          <button onClick={() => setDeleteTarget(tx.id)} aria-label={`Remover ${tx.description || tx.category?.name || 'transacao'}`} title="Remover" className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50 text-[var(--muted-foreground)] transition-colors"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile card list */}
            <div className="md:hidden divide-y divide-[var(--border)]">
              {transactions.map(tx => (
                <div key={tx.id} className="p-4 hover:bg-[var(--muted)]/50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--foreground)] truncate">{tx.description || tx.category?.name}</p>
                      {tx.savingsBox && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 mb-0.5">
                          <PiggyBank size={10} /> {tx.savingsBox.name}
                        </span>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: tx.category?.color }} />
                          {tx.category?.name}
                        </span>
                        <span className="text-xs text-[var(--muted-foreground)]">{formatDate(tx.date)}</span>
                        {tx.isAdjustment ? (
                          <span className="text-xs px-1.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">Ajuste</span>
                        ) : tx.isTransfer ? (
                          <span className="text-xs px-1.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">Transferencia</span>
                        ) : tx.isFuture ? (
                          <span className="text-xs px-1.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">Futuro</span>
                        ) : !tx.isPaid ? (
                          <span className="text-xs px-1.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">{tx.type === 'INCOME' ? 'A receber' : 'Pendente'}</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="text-right ml-3">
                      <p className={`text-sm font-semibold ${tx.type === 'INCOME' ? 'text-green-600' : 'text-red-500'}`}>
                        {tx.type === 'INCOME' ? '+' : '-'}{formatCurrency(Number(tx.amount))}
                      </p>
                      <div className="flex gap-1 mt-1 justify-end">
                        <button onClick={() => openEdit(tx)} aria-label={`Editar ${tx.description || tx.category?.name || 'transacao'}`} title="Editar" className="p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)]"><Pencil size={12} /></button>
                        <button onClick={() => setDeleteTarget(tx.id)} aria-label={`Remover ${tx.description || tx.category?.name || 'transacao'}`} title="Remover" className="p-1 rounded hover:bg-red-50 hover:text-red-500 text-[var(--muted-foreground)]"><Trash2 size={12} /></button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {data && data.pages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-1">
          <span className="text-xs text-[var(--muted-foreground)]">
            Exibindo {((page - 1) * 25 + 1).toLocaleString('pt-BR')}–{Math.min(page * 25, data.total).toLocaleString('pt-BR')} de {data.total.toLocaleString('pt-BR')} transacoes
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage(p => p - 1)}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              ← Anterior
            </button>
            <span className="px-3 text-xs text-[var(--muted-foreground)]">{page} / {data.pages}</span>
            <button
              type="button"
              onClick={() => setPage(p => p + 1)}
              disabled={page >= data.pages}
              className="px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Proximo →
            </button>
          </div>
        </div>
      )}

      {modal && (
        <TransactionModal
          key={editing?.id || 'new-transaction'}
          open={modal}
          onClose={() => { setModal(false); setEditing(null) }}
          initial={editing}
          accounts={accounts.filter(a => a.isActive)}
          categories={categories}
          savingsBoxes={savingsBoxes.filter(b => b.isActive)}
          onManageMethods={() => setPaymentMethodsOpen(true)}
        />
      )}

      <PaymentMethodsModal
        open={paymentMethodsOpen}
        onClose={() => setPaymentMethodsOpen(false)}
        accounts={accounts}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover transação"
        message="Tem certeza que deseja remover esta transação? Essa ação não pode ser desfeita."
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
        loading={deleteTransaction.isPending}
        danger
      />

      {adjustTarget && (
        <AdjustBalanceModal
          account={adjustTarget}
          onClose={() => setAdjustTarget(null)}
        />
      )}

      {quickBalanceOpen && (
        <QuickBalanceModal
          accounts={accounts}
          onClose={() => setQuickBalanceOpen(false)}
          selectedMonth={selectedMonth}
          totalInitialBalance={totalInitialBalance}
          onShowPending={() => {
            setQuickBalanceOpen(false)
            setFilters(p => ({ ...p, isFuture: 'false', isPaid: 'false' }))
          }}
        />
      )}
    </div>
  )
}
