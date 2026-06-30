import { useEffect } from 'react'
import { X, AlertTriangle } from 'lucide-react'
import Modal from './Modal'

export default function ConfirmModal({ open, title, message, onConfirm, onClose, danger, loading }) {
  useEffect(() => {
    if (!open) return
    const handleEsc = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  if (!open) return null

  return (
    <Modal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-6 w-full max-w-sm shadow-xl animate-slide-up" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              {danger && <AlertTriangle size={18} className="text-red-500" />}
              <h2 className="text-lg font-semibold text-[var(--foreground)]">{title}</h2>
            </div>
            <button onClick={onClose} aria-label="Fechar" className="p-1.5 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
              <X size={18} />
            </button>
          </div>
          <p className="text-sm text-[var(--muted-foreground)] mb-6">{message}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`flex-1 py-2.5 rounded-xl text-white text-sm font-medium transition-opacity disabled:opacity-60 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[var(--primary)] hover:opacity-90'}`}
            >
              {loading ? 'Aguarde...' : 'Confirmar'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
