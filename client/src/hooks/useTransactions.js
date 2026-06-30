import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useTransactions(filters = {}, page = 1, limit = 25) {
  return useQuery({
    queryKey: ['transactions', filters, page, limit],
    queryFn: () => api.get('/transactions', { params: { ...filters, page, limit } }).then(r => r.data),
    staleTime: 30_000,
  })
}

export function useTransactionSummary(params = {}) {
  return useQuery({
    queryKey: ['transactions-summary', params],
    queryFn: () => api.get('/transactions/summary', { params }).then(r => r.data),
    staleTime: 30_000,
  })
}

const INVALIDATE_KEYS = ['transactions', 'transactions-summary', 'accounts', 'credit-cards', 'reports-networth', 'reports-cashflow', 'budgets-status']

function invalidateAll(qc) {
  INVALIDATE_KEYS.forEach(key => qc.invalidateQueries({ queryKey: [key] }))
}

export function useCreateTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: data => api.post('/transactions', data).then(r => r.data),
    onSuccess: () => invalidateAll(qc),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao criar transação'),
  })
}

export function useUpdateTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/transactions/${id}`, data).then(r => r.data),
    onSuccess: () => invalidateAll(qc),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao atualizar transação'),
  })
}

export function useDeleteTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: id => api.delete(`/transactions/${id}`),
    onSuccess: () => invalidateAll(qc),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao remover transação'),
  })
}
