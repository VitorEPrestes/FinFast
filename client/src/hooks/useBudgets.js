import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useBudgets(params) {
  return useQuery({
    queryKey: ['budgets', params],
    queryFn: () => api.get('/budgets', { params }).then(r => r.data),
    staleTime: 60_000,
  })
}

export function useBudgetStatus() {
  return useQuery({
    queryKey: ['budgets-status'],
    queryFn: () => api.get('/budgets/status').then(r => r.data),
    staleTime: 60_000,
  })
}

function invalidateBudgets(qc) {
  qc.invalidateQueries({ queryKey: ['budgets'] })
  qc.invalidateQueries({ queryKey: ['budgets-status'] })
}

export function useCreateBudget() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: data => api.post('/budgets', data).then(r => r.data),
    onSuccess: () => invalidateBudgets(qc),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao criar orçamento'),
  })
}

export function useUpdateBudget() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/budgets/${id}`, data).then(r => r.data),
    onSuccess: () => invalidateBudgets(qc),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao atualizar orçamento'),
  })
}

export function useDeleteBudget() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: id => api.delete(`/budgets/${id}`),
    onSuccess: () => invalidateBudgets(qc),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao remover orçamento'),
  })
}
