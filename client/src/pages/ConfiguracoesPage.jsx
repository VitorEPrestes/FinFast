import { useState } from 'react'
import { useAuthStore } from '../store/authStore'
import { useUiStore } from '../store/uiStore'
import { toast } from 'sonner'
import api from '../lib/api'
import { useAccounts } from '../hooks/useAccounts'
import { useCategories, useCreateCategory, useUpdateCategory, useDeleteCategory } from '../hooks/useCategories'
import { Plus, User, Shield, CreditCard, Tag, Pencil, Trash2, X, Check } from 'lucide-react'
import { PaymentMethodsManager } from '../components/PaymentMethodsManager'

const TABS = [
  { key: 'Perfil', icon: User },
  { key: 'Seguranca', icon: Shield },
  { key: 'Carteiras', icon: CreditCard },
  { key: 'Categorias', icon: Tag },
]

const TIMEZONES = [
  { value: 'America/Sao_Paulo',  label: 'Brasília / São Paulo (BRT)' },
  { value: 'America/Manaus',     label: 'Manaus / Cuiabá (AMT)' },
  { value: 'America/Belem',      label: 'Belém / Fortaleza (BRT)' },
  { value: 'America/Recife',     label: 'Recife / Salvador (BRT)' },
  { value: 'America/Porto_Velho',label: 'Porto Velho (AMT)' },
  { value: 'America/Boa_Vista',  label: 'Boa Vista (AMT)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (ACT)' },
  { value: 'America/Noronha',    label: 'Fernando de Noronha (FNT)' },
  { value: 'UTC',                label: 'UTC' },
]

const inputCls = "input-modern"

function PerfilTab() {
  const user = useAuthStore(s => s.user)
  const setAuth = useAuthStore(s => s.setAuth)
  const { theme, setTheme } = useUiStore()
  const [form, setForm] = useState({ name: user?.name || '', preferredCurrency: user?.preferredCurrency || 'BRL', timezone: user?.timezone || 'America/Sao_Paulo' })
  const [saving, setSaving] = useState(false)

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const { data } = await api.patch('/users/me', form)
      setAuth(useAuthStore.getState().accessToken, { ...user, ...data })
      toast.success('Perfil atualizado')
    } catch { toast.error('Erro ao salvar') }
    finally { setSaving(false) }
  }

  return (
    <form onSubmit={save} className="space-y-4 max-w-sm animate-fade-in">
      <div>
        <label className="block text-sm font-medium mb-1.5 text-[var(--foreground)]">Nome</label>
        <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className={inputCls} />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1.5 text-[var(--foreground)]">Moeda preferida</label>
        <select value={form.preferredCurrency} onChange={e => setForm(p => ({ ...p, preferredCurrency: e.target.value }))} className={inputCls}>
          <option value="BRL">BRL - Real Brasileiro</option>
          <option value="USD">USD - Dolar Americano</option>
          <option value="EUR">EUR - Euro</option>
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium mb-1.5 text-[var(--foreground)]">Fuso horário</label>
        <select value={form.timezone} onChange={e => setForm(p => ({ ...p, timezone: e.target.value }))} className={inputCls}>
          {TIMEZONES.map(tz => (
            <option key={tz.value} value={tz.value}>{tz.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium mb-1.5 text-[var(--foreground)]">Tema</label>
        <select value={theme} onChange={e => setTheme(e.target.value)} className={inputCls}>
          <option value="system">Sistema</option>
          <option value="light">Claro</option>
          <option value="dark">Escuro</option>
        </select>
      </div>
      <button type="submit" disabled={saving} className="px-6 py-2.5 bg-[var(--primary)] text-white rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
        {saving ? 'Salvando...' : 'Salvar'}
      </button>
    </form>
  )
}

function SegurancaTab() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [saving, setSaving] = useState(false)

  async function save(e) {
    e.preventDefault()
    if (form.newPassword !== form.confirm) return toast.error('As senhas nao coincidem')
    setSaving(true)
    try {
      await api.patch('/users/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword })
      toast.success('Senha alterada')
      setForm({ currentPassword: '', newPassword: '', confirm: '' })
    } catch (err) { toast.error(err.response?.data?.error || 'Erro') }
    finally { setSaving(false) }
  }

  return (
    <form onSubmit={save} className="space-y-4 max-w-sm animate-fade-in">
      {[
        { label: 'Senha atual', key: 'currentPassword' },
        { label: 'Nova senha', key: 'newPassword' },
        { label: 'Confirmar nova senha', key: 'confirm' },
      ].map(f => (
        <div key={f.key}>
          <label className="block text-sm font-medium mb-1.5 text-[var(--foreground)]">{f.label}</label>
          <input type="password" required minLength={f.key !== 'currentPassword' ? 8 : 1} value={form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} className={inputCls} />
        </div>
      ))}
      <button type="submit" disabled={saving} className="px-6 py-2.5 bg-[var(--primary)] text-white rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
        {saving ? 'Alterando...' : 'Alterar senha'}
      </button>
    </form>
  )
}

function CarteirasTab() {
  const { data: accounts = [] } = useAccounts()

  return (
    <div className="max-w-3xl animate-fade-in">
      <PaymentMethodsManager accounts={accounts} />
    </div>
  )
}

function CategoryRow({ category, onEdit, onDelete }) {
  return (
    <span className="group flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full border border-[var(--border)] text-sm bg-[var(--card)] hover:shadow-sm transition-shadow">
      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: category.color }} />
      <span>{category.name}</span>
      <div className="flex items-center gap-0.5 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => onEdit(category)}
          aria-label={`Editar ${category.name}`}
          title="Editar"
          className="p-0.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          <Pencil size={11} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(category)}
          aria-label={`Excluir ${category.name}`}
          title="Excluir"
          className="p-0.5 rounded hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50 text-[var(--muted-foreground)]"
        >
          <Trash2 size={11} />
        </button>
      </div>
    </span>
  )
}

function EditCategoryModal({ category, onClose }) {
  const update = useUpdateCategory()
  const [form, setForm] = useState({ name: category.name, color: category.color })

  async function save(e) {
    e.preventDefault()
    try {
      await update.mutateAsync({ id: category.id, ...form })
      toast.success('Categoria atualizada')
      onClose()
    } catch (err) { toast.error(err.response?.data?.error || 'Erro') }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5 w-full max-w-xs shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">Editar categoria</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]"><X size={16} /></button>
        </div>
        <form onSubmit={save} className="space-y-3">
          <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nome" className={inputCls} />
          <div className="flex items-center gap-3">
            <label className="text-sm text-[var(--foreground)]">Cor:</label>
            <input type="color" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} className="h-9 w-16 rounded-xl cursor-pointer border border-[var(--border)]" />
            <span className="text-xs text-[var(--muted-foreground)]">Usada nos gráficos e etiquetas</span>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors">Cancelar</button>
            <button type="submit" disabled={update.isPending} className="flex-1 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
              {update.isPending ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CategoriasTab() {
  const { data: categories = [] } = useCategories()
  const createCategory = useCreateCategory()
  const deleteCategory = useDeleteCategory()
  const [creating, setCreating] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState({ name: '', type: 'EXPENSE', color: '#6366f1', icon: 'Tag' })

  async function saveNew(e) {
    e.preventDefault()
    try {
      await createCategory.mutateAsync(form)
      toast.success('Categoria criada')
      setCreating(false)
      setForm({ name: '', type: 'EXPENSE', color: '#6366f1', icon: 'Tag' })
    } catch (err) { toast.error(err.response?.data?.error || 'Erro') }
  }

  async function handleDelete(cat) {
    if (!window.confirm(`Excluir a categoria "${cat.name}"? Isso só é possível se não houver transações vinculadas.`)) return
    try {
      await deleteCategory.mutateAsync(cat.id)
      toast.success('Categoria removida')
    } catch (err) { toast.error(err.response?.data?.error || 'Erro') }
  }

  const expense = categories.filter(c => c.type === 'EXPENSE')
  const income = categories.filter(c => c.type === 'INCOME')

  return (
    <div className="space-y-5 max-w-lg animate-fade-in">
      {[{ label: 'Despesas', list: expense }, { label: 'Receitas', list: income }].map(({ label, list }) => (
        <div key={label}>
          <h4 className="text-sm font-medium text-[var(--muted-foreground)] mb-2">{label}</h4>
          <div className="flex flex-wrap gap-2">
            {list.map(c => (
              <CategoryRow key={c.id} category={c} onEdit={setEditTarget} onDelete={handleDelete} />
            ))}
            {list.length === 0 && <p className="text-sm text-[var(--muted-foreground)]">Nenhuma categoria</p>}
          </div>
        </div>
      ))}

      {!creating ? (
        <button onClick={() => setCreating(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-all w-full justify-center">
          <Plus size={14} /> Nova categoria
        </button>
      ) : (
        <form onSubmit={saveNew} className="space-y-3 p-4 rounded-xl border border-[var(--border)] bg-[var(--muted)] animate-fade-in">
          <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nome" className={inputCls} />
          <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className={inputCls}>
            <option value="EXPENSE">Despesa</option>
            <option value="INCOME">Receita</option>
          </select>
          <div className="flex items-center gap-3">
            <label className="text-sm text-[var(--foreground)]">Cor:</label>
            <input type="color" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} className="h-9 w-16 rounded-xl cursor-pointer border border-[var(--border)]" />
            <span className="text-xs text-[var(--muted-foreground)]">Aparece nos gráficos e etiquetas</span>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setCreating(false)} className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--card)] transition-colors">Cancelar</button>
            <button type="submit" disabled={createCategory.isPending} className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity">
              {createCategory.isPending ? 'Criando...' : 'Criar'}
            </button>
          </div>
        </form>
      )}

      {editTarget && <EditCategoryModal category={editTarget} onClose={() => setEditTarget(null)} />}
    </div>
  )
}

export default function ConfiguracoesPage() {
  const [tab, setTab] = useState('Perfil')

  return (
    <div className="space-y-6">
      <div className="flex gap-1 border-b border-[var(--border)] overflow-x-auto">
        {TABS.map(({ key, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === key ? 'border-[var(--primary)] text-[var(--primary)]' : 'border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}>
            <Icon size={15} />
            {key}
          </button>
        ))}
      </div>

      <div>
        {tab === 'Perfil' && <PerfilTab />}
        {tab === 'Seguranca' && <SegurancaTab />}
        {tab === 'Carteiras' && <CarteirasTab />}
        {tab === 'Categorias' && <CategoriasTab />}
      </div>
    </div>
  )
}
