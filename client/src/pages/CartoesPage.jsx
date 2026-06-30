import { useMemo, useState } from 'react'
import Modal from '../components/Modal'
import { AlertCircle, Banknote, CalendarDays, CheckCircle, CreditCard, Receipt, Trash2, Wallet, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAccounts } from '../hooks/useAccounts'
import {
  useCreditCardsOverview,
  useCreditCardStatements,
  useDeleteCreditCardPayment,
  usePayCreditCardStatement,
} from '../hooks/useCreditCards'
import { formatCurrency, formatDate, toApiDateTime, todayInputValue } from '../lib/utils'
import { PaymentMethodIcon, PaymentMethodsModal } from '../components/PaymentMethodsManager'

const inputCls = "input-modern"

const STATUS = {
  OPEN: { label: 'Aberta', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300', icon: CalendarDays },
  CLOSED: { label: 'Fechada', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300', icon: Receipt },
  OVERDUE: { label: 'Vencida', cls: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300', icon: AlertCircle },
  PAID: { label: 'Paga', cls: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300', icon: CheckCircle },
}

function StatusBadge({ status }) {
  const meta = STATUS[status] || STATUS.OPEN
  const Icon = meta.icon
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${meta.cls}`}>
      <Icon size={12} /> {meta.label}
    </span>
  )
}

function CardOverview({ card, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border bg-[var(--card)] p-4 text-left transition-colors ${selected ? 'border-[var(--primary)] bg-[var(--primary)]/5' : 'border-[var(--border)] hover:bg-[var(--muted)]/50'}`}
    >
      <div className="flex items-center gap-3">
        <PaymentMethodIcon type="CREDIT_CARD" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--foreground)]">{card.name}</p>
          <p className="text-xs text-[var(--muted-foreground)]">Fecha {card.closingDay || 10} - vence {card.dueDay || 15}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-[var(--muted-foreground)]">Disponivel</span>
          <p className={`mt-0.5 font-semibold ${Number(card.availableLimit ?? 0) < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>
            {formatCurrency(Number(card.availableLimit ?? 0))}
          </p>
        </div>
        <div className="text-right">
          <span className="text-[var(--muted-foreground)]">Divida aberta</span>
          <p className="mt-0.5 font-semibold text-[var(--foreground)]">{formatCurrency(Number(card.totalDebt ?? 0))}</p>
        </div>
      </div>
      <div className="mt-3">
        <div className="mb-1 flex justify-between text-[11px] text-[var(--muted-foreground)]">
          <span>Limite {formatCurrency(Number(card.creditLimit ?? 0))}</span>
          <span>{Number(card.creditUsagePercent ?? 0)}%</span>
        </div>
        <div className="h-2 rounded-full bg-[var(--muted)] overflow-hidden">
          <div className={`h-full rounded-full ${card.overLimit ? 'bg-red-500' : 'bg-[var(--primary)]'}`} style={{ width: `${Math.min(Number(card.creditUsagePercent ?? 0), 100)}%` }} />
        </div>
      </div>
    </button>
  )
}

function PayStatementModal({ statement, accounts, open, onClose }) {
  const pay = usePayCreditCardStatement()
  const sourceAccounts = accounts.filter(account => account.type !== 'CREDIT_CARD' && account.isActive)
  const [form, setForm] = useState(() => ({
    fromAccountId: sourceAccounts[0]?.id || '',
    amount: String(Number(statement?.balanceDue ?? 0)),
    paymentDate: todayInputValue(),
    notes: '',
  }))

  if (!open || !statement) return null

  async function submit(e) {
    e.preventDefault()
    try {
      await pay.mutateAsync({
        statementId: statement.id,
        fromAccountId: form.fromAccountId,
        amount: parseFloat(form.amount),
        paymentDate: toApiDateTime(form.paymentDate),
        notes: form.notes || undefined,
      })
      toast.success('Pagamento registrado')
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao pagar fatura')
    }
  }

  return (
    <Modal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Pagar fatura</h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">Saldo {formatCurrency(Number(statement.balanceDue ?? 0))}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" title="Fechar" className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Pagar com</label>
            <select required value={form.fromAccountId} onChange={e => setForm(p => ({ ...p, fromAccountId: e.target.value }))} className={inputCls}>
              <option value="">Selecione...</option>
              {sourceAccounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Valor</label>
              <input required type="number" step="0.01" min="0.01" max={Number(statement.balanceDue ?? 0)} value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Data</label>
              <input required type="date" value={form.paymentDate} onChange={e => setForm(p => ({ ...p, paymentDate: e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Observacoes</label>
            <input value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className={inputCls} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">Cancelar</button>
            <button type="submit" disabled={pay.isPending || sourceAccounts.length === 0} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
              {pay.isPending ? 'Salvando...' : 'Registrar'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </Modal>
  )
}

function StatementCard({ statement, onPay, onDeletePayment }) {
  const hasBalance = Number(statement.balanceDue ?? 0) > 0

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[var(--foreground)]">Fatura {formatDate(statement.closingDate)}</h3>
            <StatusBadge status={statement.status} />
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">
            {formatDate(statement.cycleStart)} ate {formatDate(statement.closingDate)} - vence {formatDate(statement.dueDate)}
          </p>
        </div>
        {hasBalance && (
          <button type="button" onClick={() => onPay(statement)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-3 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity">
            <Banknote size={15} /> Pagar
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
        <div>
          <span className="text-[var(--muted-foreground)]">Total</span>
          <p className="mt-0.5 font-semibold text-[var(--foreground)]">{formatCurrency(Number(statement.totalAmount ?? 0))}</p>
        </div>
        <div className="text-center">
          <span className="text-[var(--muted-foreground)]">Pago</span>
          <p className="mt-0.5 font-semibold text-green-600">{formatCurrency(Number(statement.paidAmount ?? 0))}</p>
        </div>
        <div className="text-right">
          <span className="text-[var(--muted-foreground)]">Pendente</span>
          <p className={`mt-0.5 font-semibold ${hasBalance ? 'text-red-500' : 'text-[var(--foreground)]'}`}>{formatCurrency(Number(statement.balanceDue ?? 0))}</p>
        </div>
      </div>

      {(statement.payments ?? []).length > 0 && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <p className="mb-2 text-xs font-medium text-[var(--muted-foreground)]">Pagamentos</p>
          <div className="space-y-2">
            {statement.payments.map(payment => (
              <div key={payment.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-[var(--muted-foreground)]">{formatDate(payment.paymentDate)} - {payment.fromAccount?.name}</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(payment.amount))}</span>
                  <button type="button" onClick={() => onDeletePayment(payment.id)} aria-label="Remover pagamento" title="Remover pagamento" className="p-1 rounded text-[var(--muted-foreground)] hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(statement.transactions ?? []).length > 0 && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <p className="mb-2 text-xs font-medium text-[var(--muted-foreground)]">Lancamentos</p>
          <div className="space-y-2">
            {statement.transactions.slice(0, 8).map(tx => (
              <div key={tx.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-[var(--foreground)]">{tx.description || tx.category?.name}</span>
                <span className={tx.type === 'INCOME' ? 'text-green-600' : 'text-red-500'}>
                  {tx.type === 'INCOME' ? '+' : '-'}{formatCurrency(Number(tx.amount))}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function CartoesPage() {
  const { data: cards = [], isLoading } = useCreditCardsOverview()
  const { data: accounts = [] } = useAccounts()
  const [selectedId, setSelectedId] = useState('')
  const [managerOpen, setManagerOpen] = useState(false)
  const [paying, setPaying] = useState(null)
  const deletePayment = useDeleteCreditCardPayment()

  const activeCardId = cards.some(card => card.id === selectedId) ? selectedId : cards[0]?.id || ''
  const selectedCard = useMemo(() => cards.find(card => card.id === activeCardId), [cards, activeCardId])
  const { data: statements = [] } = useCreditCardStatements(activeCardId, { includeDetails: true, limit: 12 })
  const statementTotalDue = statements.reduce((sum, statement) => sum + Number(statement.balanceDue ?? 0), 0)

  async function removePayment(paymentId) {
    if (!confirm('Remover este pagamento?')) return
    await deletePayment.mutateAsync(paymentId)
    toast.success('Pagamento removido')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Cartoes</p>
            <p className="mt-1 text-xl font-bold text-[var(--foreground)]">{cards.length}</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Divida aberta</p>
            <p className="mt-1 text-xl font-bold text-[var(--foreground)]">{formatCurrency(cards.reduce((sum, card) => sum + Number(card.totalDebt ?? 0), 0))}</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Faturas listadas</p>
            <p className="mt-1 text-xl font-bold text-[var(--foreground)]">{formatCurrency(statementTotalDue)}</p>
          </div>
        </div>
        <button type="button" onClick={() => setManagerOpen(true)} className="btn-primary text-sm">
          <CreditCard size={15} /> Gerenciar cartões
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-40 rounded-xl" />)}
        </div>
      ) : cards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] py-16 text-center text-[var(--muted-foreground)]">
          <Wallet size={42} className="mx-auto mb-3 opacity-30" />
          <p className="text-base font-medium">Nenhum cartao cadastrado</p>
          <button type="button" onClick={() => setManagerOpen(true)} className="mt-4 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity">
            Adicionar cartao
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {cards.map(card => (
              <CardOverview key={card.id} card={card} selected={card.id === activeCardId} onClick={() => setSelectedId(card.id)} />
            ))}
          </div>

          {selectedCard && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
              <div className="xl:col-span-1 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
                <div className="flex items-center gap-3">
                  <PaymentMethodIcon type="CREDIT_CARD" />
                  <div>
                    <h2 className="text-base font-semibold text-[var(--foreground)]">{selectedCard.name}</h2>
                    <p className="text-xs text-[var(--muted-foreground)]">Fatura atual vence {formatDate(selectedCard.statementDueAt)}</p>
                  </div>
                </div>
                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--muted-foreground)]">Fatura atual</span>
                    <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(selectedCard.currentStatementBalance ?? 0))}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--muted-foreground)]">Divida total</span>
                    <span className="font-semibold text-[var(--foreground)]">{formatCurrency(Number(selectedCard.totalDebt ?? 0))}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--muted-foreground)]">Disponivel</span>
                    <span className={`font-semibold ${Number(selectedCard.availableLimit ?? 0) < 0 ? 'text-red-500' : 'text-[var(--foreground)]'}`}>{formatCurrency(Number(selectedCard.availableLimit ?? 0))}</span>
                  </div>
                </div>
              </div>

              <div className="xl:col-span-2 space-y-3">
                {statements.length === 0 ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-8 text-center text-[var(--muted-foreground)]">
                    <Receipt size={36} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm font-medium">Nenhuma fatura encontrada</p>
                  </div>
                ) : (
                  statements.map(statement => (
                    <StatementCard key={statement.id} statement={statement} onPay={setPaying} onDeletePayment={removePayment} />
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}

      {paying && <PayStatementModal key={paying.id} statement={paying} accounts={accounts} open={Boolean(paying)} onClose={() => setPaying(null)} />}
      <PaymentMethodsModal open={managerOpen} onClose={() => setManagerOpen(false)} accounts={accounts} />
    </div>
  )
}
