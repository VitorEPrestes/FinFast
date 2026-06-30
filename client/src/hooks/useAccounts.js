import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useAccounts() {
  return useQuery({
    queryKey: ['accounts'],
    queryFn: () => api.get('/accounts').then(r => r.data),
    staleTime: 60_000,
  })
}

export function useActiveAccounts() {
  const { data = [], ...rest } = useAccounts()
  return { data: data.filter(a => a.isActive), ...rest }
}

export function useCreateAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: data => api.post('/accounts', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao criar conta'),
  })
}

export function useUpdateAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/accounts/${id}`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
      qc.invalidateQueries({ queryKey: ['transactions-summary'] })
      qc.invalidateQueries({ queryKey: ['reports-networth'] })
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao atualizar conta'),
  })
}

export function useAdjustAccountBalance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, desiredBalance }) =>
      api.post(`/accounts/${id}/adjust-balance`, { desiredBalance }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['transactions-summary'] })
      qc.invalidateQueries({ queryKey: ['reports-networth'] })
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao ajustar saldo'),
  })
}

export function useDeleteAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: id => api.delete(`/accounts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao remover conta'),
  })
}
