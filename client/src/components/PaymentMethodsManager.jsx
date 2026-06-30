import { useState } from 'react'
import { Pencil, Plus, Trash2, Wallet, X } from 'lucide-react'
import Modal from './Modal'
import { toast } from 'sonner'
import { useCreateAccount, useDeleteAccount, useUpdateAccount, useAdjustAccountBalance } from '../hooks/useAccounts'
import { formatCurrency, formatDate } from '../lib/utils'
import { PAYMENT_METHOD_TYPES, getPaymentMethodMeta } from '../lib/paymentMethods'

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6', '#64748b']
const inputCls = "input-modern"

function emptyForm() {
  return {
    name: '',
    type: 'CREDIT_CARD',
    initialBalance: 0,
    creditLimit: '',
    closingDay: 10,
    dueDay: 15,
    currency: 'BRL',
    color: '#6366f1',
  }
}

function accountToForm(account) {
  const calcBalance = Number(account.balance ?? account.initialBalance ?? 0)
  return {
    id: account.id,
    name: account.name || '',
    type: account.type || 'OTHER',
    initialBalance: Number(account.initialBalance ?? 0),
    currentBalance: calcBalance,
    _currentBalance: calcBalance,  // saldo original para detectar mudança
    creditLimit: Number(account.creditLimit ?? 0),
    closingDay: account.closingDay || 10,
    dueDay: account.dueDay || 15,
    currency: account.currency || 'BRL',
    color: account.color || '#6366f1',
  }
}

export function PaymentMethodIcon({ type, className = 'h-9 w-9' }) {
  const meta = getPaymentMethodMeta(type)
  const Icon = meta.icon
  return (
    <div className={`${className} rounded-xl flex items-center justify-center shrink-0 ${meta.tone}`}>
      <Icon size={18} />
    </div>
  )
}

function PaymentMethodForm({ form, setForm, onSubmit, onCancel, isSaving, isEditing }) {
  const isCreditCard = form.type === 'CREDIT_CARD'

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4 animate-fade-in">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Nome</label>
          <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nubank, Itau, Dinheiro..." className={inputCls} />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Tipo</label>
          <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className={inputCls}>
            {Object.entries(PAYMENT_METHOD_TYPES).map(([value, meta]) => (
              <option key={value} value={value}>{meta.label}</option>
            ))}
          </select>
        </div>

        <div>
          {isCreditCard ? (
            <>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Limite total</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.creditLimit}
                onChange={e => setForm(p => ({ ...p, creditLimit: e.target.value }))}
                className={inputCls}
                placeholder="0,00"
              />
            </>
          ) : isEditing ? (
            <>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">
                Saldo atual real
                <span className="ml-1 text-[var(--primary)] font-normal">(corrigir)</span>
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.currentBalance}
                onChange={e => setForm(p => ({ ...p, currentBalance: e.target.value }))}
                className={inputCls}
                placeholder="0,00"
              />
              <p className="mt-1 text-[10px] text-[var(--muted-foreground)]">
                Digite o saldo real que esta conta tem hoje. O sistema ajusta automaticamente.
              </p>
            </>
          ) : (
            <>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Saldo inicial</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.initialBalance}
                onChange={e => setForm(p => ({ ...p, initialBalance: e.target.value }))}
                className={inputCls}
                placeholder="0,00"
              />
            </>
          )}
        </div>

        {isCreditCard && (
          <>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Fecha dia</label>
              <input type="number" min="1" max="31" required value={form.closingDay} onChange={e => setForm(p => ({ ...p, closingDay: e.target.value }))} className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Vence dia</label>
              <input type="number" min="1" max="31" required value={form.dueDay} onChange={e => setForm(p => ({ ...p, dueDay: e.target.value }))} className={inputCls} />
            </div>
          </>
        )}
      </div>

      <div>
        <span className="block text-xs font-medium mb-2 text-[var(--muted-foreground)]">Cor</span>
        <div className="flex flex-wrap gap-2">
          {COLORS.map(color => (
            <button
              type="button"
              key={color}
              onClick={() => setForm(p => ({ ...p, color }))}
              aria-label={`Usar cor ${color}`}
              className={`h-7 w-7 rounded-full border-2 transition-transform ${form.color === color ? 'border-[var(--foreground)] scale-105' : 'border-transparent'}`}
              style={{ background: color }}
            />
          ))}
        </div>
      </div>

      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onCancel} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--card)] transition-colors">Cancelar</button>
        <button type="submit" disabled={isSaving} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
          {isSaving ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}

export function PaymentMethodsManager({ accounts = [] }) {
  const createAccount = useCreateAccount()
  const updateAccount = useUpdateAccount()
  const adjustBalance = useAdjustAccountBalance()
  const deleteAccount = useDeleteAccount()
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  function startNew() {
    setEditingId(null)
    setForm(emptyForm())
    setShowForm(true)
  }

  function startEdit(account) {
    setEditingId(account.id)
    setForm(accountToForm(account))
    setShowForm(true)
  }

  function cancelForm() {
    setEditingId(null)
    setForm(emptyForm())
    setShowForm(false)
  }

  async function save(e) {
    e.preventDefault()

    const metaPayload = {
      name: form.name.trim(),
      type: form.type,
      creditLimit: form.type === 'CREDIT_CARD' ? parseFloat(form.creditLimit || 0) : null,
      closingDay: form.type === 'CREDIT_CARD' ? parseInt(form.closingDay || 10) : null,
      dueDay: form.type === 'CREDIT_CARD' ? parseInt(form.dueDay || 15) : null,
      currency: form.currency || 'BRL',
      color: form.color,
    }

    try {
      if (editingId) {
        // Atualiza metadados da conta (nome, cor, etc.)
        await updateAccount.mutateAsync({ id: editingId, ...metaPayload })
        // Se não é cartão e o saldo mudou, corrige via transação de ajuste
        if (form.type !== 'CREDIT_CARD') {
          const desiredCurrent = parseFloat(form.currentBalance || 0)
          const currentBalance = Number(form._currentBalance ?? form.currentBalance ?? 0)
          if (Math.abs(desiredCurrent - currentBalance) >= 0.01) {
            await adjustBalance.mutateAsync({ id: editingId, desiredBalance: desiredCurrent })
          }
        }
        toast.success('Saldo atualizado com sucesso')
      } else {
        const initialBalance = form.type === 'CREDIT_CARD' ? 0 : parseFloat(form.initialBalance || 0)
        await createAccount.mutateAsync({ ...metaPayload, initialBalance })
        toast.success('Forma de pagamento criada')
      }
      cancelForm()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao salvar')
    }
  }

  async function remove(account) {
    if (!confirm(`Remover ${account.name}?`)) return
    await deleteAccount.mutateAsync(account.id)
    toast.success('Forma de pagamento removida')
  }

  const isSaving = createAccount.isPending || updateAccount.isPending || adjustBalance.isPending

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--foreground)]">Carteiras e cartoes</h3>
        </div>
        <button type="button" onClick={startNew} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 transition-opacity">
          <Plus size={14} /> Adicionar
        </button>
      </div>

      {accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-[var(--muted-foreground)]">
          <Wallet size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm font-medium">Nenhuma forma de pagamento cadastrada</p>
          <p className="text-xs mt-1">Crie uma carteira ou cartao para lancar transacoes.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {accounts.map(account => {
            const meta = getPaymentMethodMeta(account.type)
            const count = account._count?.transactions ?? 0
            const isCreditCard = account.type === 'CREDIT_CARD'
            return (
              <div key={account.id} className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PaymentMethodIcon type={account.type} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--foreground)]">{account.name}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">{meta.label} - {count} transacoes</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => startEdit(account)} aria-label={`Editar ${account.name}`} title="Editar" className="p-1.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors">
                      <Pencil size={14} />
                    </button>
                    <button type="button" onClick={() => remove(account)} aria-label={`Remover ${account.name}`} title="Remover" className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50 text-[var(--muted-foreground)] transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {isCreditCard ? (
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-[var(--muted-foreground)]">Fatura atual</span>
                        <p className="mt-0.5 font-semibold text-[var(--foreground)]">{formatCurrency(Number(account.currentStatementBalance ?? account.currentStatementAmount ?? 0))}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-[var(--muted-foreground)]">Disponivel</span>
                        <p className={`mt-0.5 font-semibold ${Number(account.availableLimit ?? 0) < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>{formatCurrency(Number(account.availableLimit ?? 0))}</p>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--muted)] overflow-hidden">
                      <div className={`h-full rounded-full ${account.overLimit ? 'bg-red-500' : 'bg-[var(--primary)]'}`} style={{ width: `${Math.min(Number(account.creditUsagePercent ?? 0), 100)}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                      <span>Divida {formatCurrency(Number(account.totalDebt ?? 0))}</span>
                      <span>Fecha {formatDate(account.statementClosesAt)} - Vence {formatDate(account.statementDueAt)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-foreground)]">Saldo no app</span>
                    <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(account.balance ?? account.initialBalance ?? 0))}</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showForm && (
        <PaymentMethodForm
          form={form}
          setForm={setForm}
          onSubmit={save}
          onCancel={cancelForm}
          isSaving={isSaving}
          isEditing={!!editingId}
        />
      )}
    </div>
  )
}

export function PaymentMethodsModal({ open, onClose, accounts }) {
  if (!open) return null

  return (
    <Modal>
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Carteiras e cartoes</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" title="Fechar" className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
            <X size={18} />
          </button>
        </div>
        <PaymentMethodsManager accounts={accounts} />
      </div>
    </div>
    </Modal>
  )
}
