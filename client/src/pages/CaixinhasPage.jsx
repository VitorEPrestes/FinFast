import { useState } from 'react'
import { Plus, Pencil, Trash2, PiggyBank, TrendingUp, ArrowDownLeft, ArrowUpRight, Info } from 'lucide-react'
import { toast } from 'sonner'
import Modal from '../components/Modal'
import ConfirmModal from '../components/ConfirmModal'
import { formatCurrency } from '../lib/utils'
import {
  useSavingsBoxes, useCreateSavingsBox, useUpdateSavingsBox, useDeleteSavingsBox,
} from '../hooks/useSavingsBoxes'

const YIELD_LABELS = {
  CDI: 'CDI', CDB: 'CDB', LCI: 'LCI', LCA: 'LCA',
  POUPANCA: 'Poupança', FIXED: 'Taxa fixa', OTHER: 'Outro',
}
const YIELD_OPTIONS = Object.entries(YIELD_LABELS)

const DEFAULT_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#3b82f6', '#ef4444', '#14b8a6',
]

function emptyForm() {
  return { name: '', provider: '', yieldType: 'CDI', yieldRate: '100', color: '#6366f1', icon: '' }
}

function BoxModal({ open, onClose, initial }) {
  const create = useCreateSavingsBox()
  const update = useUpdateSavingsBox()
  const isEdit = !!initial
  const [form, setForm] = useState(initial ? {
    name: initial.name,
    provider: initial.provider ?? '',
    yieldType: initial.yieldType,
    yieldRate: String(Number(initial.yieldRate)),
    color: initial.color ?? '#6366f1',
    icon: initial.icon ?? '',
  } : emptyForm())

  if (!open) return null
  const inp = 'input-modern'

  async function submit(e) {
    e.preventDefault()
    if (!form.name.trim()) return toast.error('Nome é obrigatório')
    const rate = parseFloat(form.yieldRate)
    if (isNaN(rate) || rate < 0) return toast.error('Taxa inválida')
    const payload = {
      name: form.name.trim(),
      provider: form.provider.trim() || null,
      yieldType: form.yieldType,
      yieldRate: rate,
      color: form.color || null,
      icon: form.icon.trim() || null,
    }
    try {
      if (isEdit) {
        await update.mutateAsync({ id: initial.id, ...payload })
      } else {
        await create.mutateAsync(payload)
      }
      onClose()
    } catch {}
  }

  const isPending = create.isPending || update.isPending

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 modal-backdrop" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
          <h2 className="text-lg font-semibold mb-5 text-[var(--foreground)]">
            {isEdit ? 'Editar caixinha' : 'Nova caixinha'}
          </h2>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Nome</label>
              <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className={inp} placeholder="Ex: Caixinha Nubank" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Provedor (opcional)</label>
              <input value={form.provider} onChange={e => setForm(p => ({ ...p, provider: e.target.value }))} className={inp} placeholder="Ex: Nubank, Inter, XP…" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Tipo de rendimento</label>
                <select value={form.yieldType} onChange={e => setForm(p => ({ ...p, yieldType: e.target.value }))} className={inp}>
                  {YIELD_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">
                  {form.yieldType === 'CDI' ? '% do CDI' : 'Taxa a.a. (%)'}
                </label>
                <input type="number" inputMode="decimal" step="0.01" value={form.yieldRate} onChange={e => setForm(p => ({ ...p, yieldRate: e.target.value }))} className={inp} placeholder="100" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">Emoji / ícone (opcional)</label>
              <input value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} className={inp} placeholder="🐷  💰  🎯" maxLength={8} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-2 text-[var(--muted-foreground)]">Cor</label>
              <div className="flex gap-2 flex-wrap">
                {DEFAULT_COLORS.map(c => (
                  <button key={c} type="button" onClick={() => setForm(p => ({ ...p, color: c }))}
                    className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
                    style={{ background: c, borderColor: form.color === c ? 'white' : 'transparent' }}
                  />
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

function YieldBadge({ yieldType, yieldRate }) {
  const label = YIELD_LABELS[yieldType] ?? yieldType
  const text = yieldType === 'CDI'
    ? `${Number(yieldRate)}% ${label}`
    : `${Number(yieldRate)}% a.a.`
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-400">
      <TrendingUp size={10} />
      {text}
    </span>
  )
}

function BoxCard({ box, onEdit, onDelete }) {
  const balance = Number(box.balance ?? 0)
  const yieldEst = Number(box.estimatedYield ?? 0)
  const deposits = Number(box.totalDeposits ?? 0)
  const withdrawals = Number(box.totalWithdrawals ?? 0)

  return (
    <div className="card-modern rounded-2xl p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
            style={{ background: (box.color ?? '#6366f1') + '25' }}>
            {box.icon || <PiggyBank size={20} style={{ color: box.color ?? '#6366f1' }} />}
          </div>
          <div>
            <p className="font-semibold text-[var(--foreground)] leading-tight">{box.name}</p>
            {box.provider && <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{box.provider}</p>}
          </div>
        </div>
        <div className="flex gap-1 shrink-0">
          <button onClick={onEdit} className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"><Pencil size={14} /></button>
          <button onClick={onDelete} className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:bg-red-500/10 hover:text-red-400 transition-colors"><Trash2 size={14} /></button>
        </div>
      </div>

      {/* Balance */}
      <div>
        <p className="text-xs text-[var(--muted-foreground)] mb-0.5">Saldo atual</p>
        <p className="text-2xl font-bold" style={{ color: box.color ?? '#6366f1' }}>
          {formatCurrency(balance)}
        </p>
        {yieldEst > 0 && (
          <p className="text-xs text-emerald-400 mt-0.5 flex items-center gap-1">
            <TrendingUp size={11} />
            +{formatCurrency(yieldEst)} rendimento estimado
          </p>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl p-2.5 bg-[var(--muted)]/40">
          <div className="flex items-center gap-1 text-[10px] text-[var(--muted-foreground)] mb-0.5">
            <ArrowDownLeft size={10} className="text-red-400" /> Depositado
          </div>
          <p className="text-sm font-semibold text-[var(--foreground)]">{formatCurrency(deposits)}</p>
        </div>
        <div className="rounded-xl p-2.5 bg-[var(--muted)]/40">
          <div className="flex items-center gap-1 text-[10px] text-[var(--muted-foreground)] mb-0.5">
            <ArrowUpRight size={10} className="text-emerald-400" /> Retirado
          </div>
          <p className="text-sm font-semibold text-[var(--foreground)]">{formatCurrency(withdrawals)}</p>
        </div>
      </div>

      {/* Yield badge */}
      <div className="flex items-center justify-between">
        <YieldBadge yieldType={box.yieldType} yieldRate={box.yieldRate} />
        {box.daysInvested > 0 && (
          <span className="text-[11px] text-[var(--muted-foreground)]">{box.daysInvested} dias</span>
        )}
      </div>
    </div>
  )
}

export default function CaixinhasPage() {
  const { data: boxes = [], isLoading } = useSavingsBoxes()
  const deleteBox = useDeleteSavingsBox()
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const totalBalance = boxes.reduce((sum, b) => sum + Number(b.balance ?? 0), 0)
  const totalYield = boxes.reduce((sum, b) => sum + Number(b.estimatedYield ?? 0), 0)

  function openNew() { setEditTarget(null); setModalOpen(true) }
  function openEdit(box) { setEditTarget(box); setModalOpen(true) }
  function closeModal() { setModalOpen(false); setEditTarget(null) }

  async function confirmDelete() {
    if (!deleteTarget) return
    await deleteBox.mutateAsync(deleteTarget.id)
    setDeleteTarget(null)
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">Caixinhas</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-0.5">Reservas e investimentos de curto prazo</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium">
          <Plus size={16} /> Nova caixinha
        </button>
      </div>

      {/* Summary cards */}
      {boxes.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="card-modern rounded-2xl p-4">
            <p className="text-xs text-[var(--muted-foreground)] mb-1">Total nas caixinhas</p>
            <p className="text-2xl font-bold text-[var(--foreground)]">{formatCurrency(totalBalance)}</p>
          </div>
          <div className="card-modern rounded-2xl p-4">
            <p className="text-xs text-[var(--muted-foreground)] mb-1 flex items-center gap-1">
              Rendimento estimado <Info size={11} className="opacity-50" />
            </p>
            <p className="text-2xl font-bold text-emerald-400">+{formatCurrency(totalYield)}</p>
            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">Baseado no CDI de referência (10,65% a.a.)</p>
          </div>
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-52 rounded-2xl" />)}
        </div>
      ) : boxes.length === 0 ? (
        <div className="text-center py-20 text-[var(--muted-foreground)]">
          <PiggyBank size={48} className="mx-auto mb-4 opacity-30" />
          <p className="font-medium">Nenhuma caixinha ainda</p>
          <p className="text-sm mt-1">Crie uma caixinha e vincule transações a ela.</p>
          <button onClick={openNew} className="btn-primary mt-4 px-5 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2">
            <Plus size={15} /> Criar caixinha
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {boxes.map(box => (
            <BoxCard key={box.id} box={box} onEdit={() => openEdit(box)} onDelete={() => setDeleteTarget(box)} />
          ))}
        </div>
      )}

      {/* Hint */}
      {boxes.length > 0 && (
        <p className="text-xs text-[var(--muted-foreground)] flex items-center gap-1.5">
          <Info size={12} />
          Para registrar um depósito, crie uma transação de saída e selecione a caixinha no formulário.
        </p>
      )}

      {modalOpen && <BoxModal open={modalOpen} onClose={closeModal} initial={editTarget} />}

      {deleteTarget && (
        <ConfirmModal
          open={!!deleteTarget}
          title="Remover caixinha"
          description={`Remover "${deleteTarget.name}"? As transações vinculadas não serão apagadas, apenas desvinculadas.`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
          confirmLabel="Remover"
          danger
        />
      )}
    </div>
  )
}
