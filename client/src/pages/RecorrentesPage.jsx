import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { Plus, Play, Trash2, Repeat, Pencil, X } from 'lucide-react'
import { toast } from 'sonner'
import api from '../lib/api'
import { formatCurrency, formatDate, toApiDateTime, toDateInputValue, todayInputValue } from '../lib/utils'
import { useActiveAccounts } from '../hooks/useAccounts'
import { useCategories } from '../hooks/useCategories'

const FREQ_LABELS = { DAILY: 'Diario', WEEKLY: 'Semanal', BIWEEKLY: 'Quinzenal', MONTHLY: 'Mensal', YEARLY: 'Anual' }

function emptyRuleForm() {
  return {
    description: '', amount: '', type: 'EXPENSE', categoryId: '', accountId: '',
    frequency: 'MONTHLY', interval: 1, startDate: todayInputValue(), endDate: '',
  }
}

function ruleToForm(rule) {
  return {
    description: rule.description,
    amount: String(Number(rule.amount)),
    type: rule.type,
    categoryId: rule.categoryId || '',
    accountId: rule.accountId || '',
    frequency: rule.frequency,
    interval: rule.interval ?? 1,
    startDate: toDateInputValue(rule.startDate),
    endDate: rule.endDate ? toDateInputValue(rule.endDate) : '',
  }
}

function RuleModal({ open, onClose, initial }) {
  const qc = useQueryClient()
  const { data: accounts = [] } = useActiveAccounts()
  const { data: categories = [] } = useCategories()
  const [form, setForm] = useState(() => initial ? ruleToForm(initial) : emptyRuleForm())

  useEffect(() => {
    if (open) setForm(initial ? ruleToForm(initial) : emptyRuleForm())
  }, [open, initial])

  useEffect(() => {
    if (!open) return
    function handleEsc(e) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  if (!open) return null
  const cats = categories.filter(c => c.type === form.type)
  const inputCls = "input-modern"
  const isEditing = Boolean(initial)

  async function submit(e) {
    e.preventDefault()
    const payload = {
      ...form,
      amount: parseFloat(form.amount),
      interval: parseInt(form.interval),
      startDate: toApiDateTime(form.startDate),
      endDate: form.endDate ? toApiDateTime(form.endDate, true) : null,
    }
    try {
      if (isEditing) {
        await api.patch(`/recurring/${initial.id}`, payload)
        toast.success('Regra atualizada')
      } else {
        await api.post('/recurring', payload)
        toast.success('Regra criada')
      }
      qc.invalidateQueries({ queryKey: ['recurring'] })
      onClose()
    } catch (err) { toast.error(err.response?.data?.error || 'Erro') }
  }

  return (
    <Modal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl max-h-[90vh] overflow-y-auto animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{isEditing ? 'Editar regra' : 'Nova transacao recorrente'}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]"><X size={16} /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div className="flex gap-2">
            {['EXPENSE', 'INCOME'].map(t => (
              <button type="button" key={t} onClick={() => setForm(p => ({ ...p, type: t, categoryId: '' }))}
                className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${form.type === t ? (t === 'EXPENSE' ? 'bg-red-500 text-white' : 'bg-green-500 text-white') : 'bg-[var(--muted)] text-[var(--muted-foreground)]'}`}>
                {t === 'EXPENSE' ? 'Despesa' : 'Receita'}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Descricao</label>
            <input required value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className={inputCls} placeholder="Ex: Aluguel" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Valor (R$)</label>
            <input type="number" inputMode="decimal" step="0.01" required value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} className={inputCls} placeholder="0,00" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Frequencia</label>
            <select value={form.frequency} onChange={e => setForm(p => ({ ...p, frequency: e.target.value }))} className={inputCls}>
              {Object.entries(FREQ_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Conta</label>
            <select value={form.accountId} onChange={e => setForm(p => ({ ...p, accountId: e.target.value }))} className={inputCls}>
              <option value="">Selecione...</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Categoria</label>
            <select value={form.categoryId} onChange={e => setForm(p => ({ ...p, categoryId: e.target.value }))} className={inputCls}>
              <option value="">Selecione...</option>
              {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Inicio</label>
            <input type="date" required value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} className={inputCls} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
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

function ToggleSwitch({ active, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={ariaLabel}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2 focus:ring-offset-[var(--card)] ${active ? 'bg-green-500' : 'bg-[var(--muted-foreground)]/40'}`}
    >
      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${active ? 'translate-x-4' : 'translate-x-0.5'}`} />
    </button>
  )
}

export default function RecorrentesPage() {
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const qc = useQueryClient()

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['recurring'],
    queryFn: () => api.get('/recurring').then(r => r.data),
  })

  async function runNow(id) {
    try {
      await api.post(`/recurring/${id}/run`)
      qc.invalidateQueries({ queryKey: ['recurring'] })
      toast.success('Transacao gerada')
    } catch (err) { toast.error(err.response?.data?.error || 'Erro') }
  }

  async function toggleActive(rule) {
    try {
      await api.patch(`/recurring/${rule.id}`, { isActive: !rule.isActive })
      qc.invalidateQueries({ queryKey: ['recurring'] })
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao alterar status')
    }
  }

  async function deleteRule(rule) {
    setDeleting(true)
    try {
      await api.delete(`/recurring/${rule.id}`)
      qc.invalidateQueries({ queryKey: ['recurring'] })
      toast.success('Regra removida')
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao remover')
    } finally {
      setDeleting(false)
    }
  }

  function openEdit(rule) {
    setEditing(rule)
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
          <Plus size={15} /> Nova regra
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}
        </div>
      ) : rules.length === 0 ? (
          <div className="text-center py-16 text-[var(--muted-foreground)]">
            <Repeat size={48} className="mx-auto mb-4 opacity-30" />
            <p className="text-lg font-medium">Nenhuma transacao recorrente</p>
            <p className="text-sm mt-1">Configure transacoes que se repetem automaticamente</p>
          </div>
        ) : (
          <div className="space-y-3">
            {rules.map(rule => (
              <div key={rule.id} className={`card-hover bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${!rule.isActive ? 'opacity-60' : ''}`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${rule.type === 'INCOME' ? 'bg-green-100 dark:bg-green-950' : 'bg-red-100 dark:bg-red-950'}`}>
                    <Repeat size={18} className={rule.type === 'INCOME' ? 'text-green-600' : 'text-red-500'} />
                  </div>
                  <div>
                    <p className="font-medium text-sm text-[var(--foreground)]">{rule.description}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {FREQ_LABELS[rule.frequency]} · {formatCurrency(Number(rule.amount))}
                      {rule.nextRunAt && ` · Proxima: ${formatDate(rule.nextRunAt)}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 ml-13 sm:ml-0">
                  <div className="flex items-center gap-2">
                    <ToggleSwitch
                      active={rule.isActive}
                      onChange={() => toggleActive(rule)}
                      ariaLabel={`${rule.isActive ? 'Desativar' : 'Ativar'} regra ${rule.description}`}
                    />
                    <span className="text-xs text-[var(--muted-foreground)]">{rule.isActive ? 'Ativo' : 'Inativo'}</span>
                  </div>
                  <button onClick={() => runNow(rule.id)} aria-label={`Executar agora ${rule.description}`} title="Executar agora" className="p-1.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors">
                    <Play size={14} />
                  </button>
                  <button onClick={() => openEdit(rule)} aria-label={`Editar ${rule.description}`} title="Editar" className="p-1.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors">
                    <Pencil size={14} />
                  </button>
                  <button onClick={() => setDeleteTarget(rule)} aria-label={`Remover regra ${rule.description}`} title="Remover regra" className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50 text-[var(--muted-foreground)] transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

      <RuleModal open={modal} onClose={closeModal} initial={editing} />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover regra recorrente"
        message={`Tem certeza que deseja remover a regra "${deleteTarget?.description}"? Transações já criadas não serão afetadas.`}
        onConfirm={() => deleteRule(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        loading={deleting}
        danger
      />
    </div>
  )
}
