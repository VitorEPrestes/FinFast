import { useState, useEffect } from 'react'
import { Plus, Trash2, PlusCircle, Target } from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { toast } from 'sonner'
import { useGoals, useCreateGoal, useAddContribution, useDeleteGoal } from '../hooks/useGoals'
import { formatCurrency, formatDate, toApiDateTime, getDaysRemaining } from '../lib/utils'

function GoalModal({ open, onClose }) {
  const create = useCreateGoal()
  const [form, setForm] = useState({ name: '', description: '', targetAmount: '', deadline: '', icon: '', color: '#6366f1' })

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
    const parsedAmount = parseFloat(form.targetAmount)
    if (!parsedAmount || parsedAmount <= 0) return toast.error('Valor alvo deve ser maior que zero')
    if (!form.name.trim()) return toast.error('Nome da meta é obrigatório')
    try {
      await create.mutateAsync({ ...form, targetAmount: parsedAmount, deadline: form.deadline ? toApiDateTime(form.deadline, true) : null })
      toast.success('Meta criada')
      onClose()
    } catch (err) { toast.error(err.response?.data?.error || 'Erro ao criar') }
  }

  return (
    <Modal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold mb-5 text-[var(--foreground)]">Nova meta</h2>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Nome da meta</label>
            <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className={inputCls} placeholder="Ex: Fundo de emergencia" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Valor alvo (R$)</label>
            <input type="number" inputMode="decimal" step="0.01" required value={form.targetAmount} onChange={e => setForm(p => ({ ...p, targetAmount: e.target.value }))} className={inputCls} placeholder="0,00" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Prazo (opcional)</label>
            <input type="date" value={form.deadline} onChange={e => setForm(p => ({ ...p, deadline: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Emoji</label>
            <input value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} className={inputCls} placeholder="Ex: alvo, foguete" />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
            <button type="submit" disabled={create.isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
              {create.isPending ? 'Criando...' : 'Criar'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </Modal>
  )
}

function ContribModal({ open, goal, onClose }) {
  const addContribution = useAddContribution()
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    function handleEsc(e) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  if (!open || !goal) return null

  async function submit(e) {
    e.preventDefault()
    try {
      await addContribution.mutateAsync({ goalId: goal.id, amount: parseFloat(amount), note })
      toast.success('Aporte adicionado!')
      setAmount('')
      setNote('')
      onClose()
    } catch (err) { toast.error(err.response?.data?.error || 'Erro') }
  }

  return (
    <Modal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-xs shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold mb-1 text-[var(--foreground)]">Adicionar aporte</h2>
        <p className="text-sm text-[var(--muted-foreground)] mb-4">{goal.name}</p>
        <form onSubmit={submit} className="space-y-3">
          <input type="number" inputMode="decimal" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="Valor (R$)" className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-colors" />
          <input value={note} onChange={e => setNote(e.target.value)} placeholder="Observacao (opcional)" className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-colors" />
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
            <button type="submit" disabled={addContribution.isPending} className="flex-1 py-2.5 rounded-xl bg-green-500 text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
              {addContribution.isPending ? 'Salvando...' : 'Aportar'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </Modal>
  )
}

export default function MetasPage() {
  const [modal, setModal] = useState(false)
  const [contribGoal, setContribGoal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const { data: goals = [], isLoading } = useGoals()
  const deleteGoal = useDeleteGoal()

  const active = goals.filter(g => g.status === 'ACTIVE')
  const others = goals.filter(g => g.status !== 'ACTIVE')

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button onClick={() => setModal(true)} className="btn-primary text-sm">
          <Plus size={15} /> Nova meta
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-44 rounded-xl" />)}
        </div>
      ) : goals.length === 0 ? (
          <div className="text-center py-16 text-[var(--muted-foreground)]">
            <Target size={48} className="mx-auto mb-4 opacity-30" />
            <p className="text-lg font-medium">Nenhuma meta definida</p>
            <p className="text-sm mt-1">Crie metas financeiras e acompanhe seu progresso</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {active.map(g => {
                const pct = Math.min(Math.round((Number(g.currentAmount) / Number(g.targetAmount)) * 100), 100)
                const daysLeft = getDaysRemaining(g.deadline)
                const remaining = Number(g.targetAmount) - Number(g.currentAmount)
                const monthsLeft = daysLeft != null ? Math.max(daysLeft / 30, 1) : null
                const monthlyNeeded = (monthsLeft && remaining > 0) ? remaining / monthsLeft : null
                return (
                  <div key={g.id} className="card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{g.icon || ''}</span>
                        <div>
                          <h3 className="font-semibold text-[var(--foreground)] text-sm">{g.name}</h3>
                          {daysLeft != null && (
                            <p className={`text-xs font-medium ${daysLeft < 0 ? 'text-red-500' : daysLeft <= 30 ? 'text-amber-500' : 'text-[var(--muted-foreground)]'}`}>
                              {daysLeft < 0 ? `${Math.abs(daysLeft)} dias atrasado` : `${daysLeft} dias restantes`}
                            </p>
                          )}
                        </div>
                      </div>
                      <button onClick={() => setDeleteTarget(g)}
                        aria-label={`Remover meta ${g.name}`}
                        title="Remover meta"
                        className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50 text-[var(--muted-foreground)] transition-colors"><Trash2 size={14} /></button>
                    </div>

                    <div className="mb-3">
                      <div className="flex justify-between text-xs text-[var(--muted-foreground)] mb-1">
                        <span>{formatCurrency(Number(g.currentAmount))}</span>
                        <span className="font-medium text-[var(--foreground)]">{pct}%</span>
                        <span>{formatCurrency(Number(g.targetAmount))}</span>
                      </div>
                      <div className="h-3 bg-[var(--muted)] rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                      </div>
                      {monthlyNeeded != null && pct < 100 && (
                        <p className="text-xs text-[var(--muted-foreground)] mt-1.5">
                          Poupar {formatCurrency(monthlyNeeded)}/mês para atingir a tempo
                        </p>
                      )}
                    </div>

                    <button onClick={() => setContribGoal(g)}
                      className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl border border-[var(--border)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
                      <PlusCircle size={14} /> Adicionar aporte
                    </button>
                  </div>
                )
              })}
            </div>

            {others.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-[var(--muted-foreground)] mb-3">Outras metas</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {others.map(g => (
                    <div key={g.id} className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 opacity-60">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{g.icon || ''}</span>
                        <div>
                          <p className="font-medium text-sm text-[var(--foreground)]">{g.name}</p>
                          <p className="text-xs text-[var(--muted-foreground)]">{g.status === 'COMPLETED' ? 'Concluida' : g.status}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

      <GoalModal open={modal} onClose={() => setModal(false)} />
      <ContribModal open={!!contribGoal} goal={contribGoal} onClose={() => setContribGoal(null)} />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover meta"
        message={`Tem certeza que deseja remover "${deleteTarget?.name}"? Essa ação não pode ser desfeita.`}
        onConfirm={async () => { await deleteGoal.mutateAsync(deleteTarget.id); toast.success('Meta removida'); setDeleteTarget(null) }}
        onClose={() => setDeleteTarget(null)}
        loading={deleteGoal.isPending}
        danger
      />
    </div>
  )
}
