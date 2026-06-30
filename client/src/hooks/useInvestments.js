import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useInvestments() {
  return useQuery({
    queryKey: ['investments'],
    queryFn: () => api.get('/investments').then(r => r.data),
    staleTime: 60_000,
  })
}

export function useInvestment(id) {
  return useQuery({
    queryKey: ['investments', id],
    queryFn: () => api.get(`/investments/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 60_000,
  })
}

export function useCreateInvestment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: data => api.post('/investments', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['investments'] })
      toast.success('Investimento criado!')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao criar investimento'),
  })
}

export function useUpdateInvestment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/investments/${id}`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['investments'] })
      toast.success('Investimento atualizado!')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao atualizar'),
  })
}

export function useUpdatePrice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, currentPrice }) => api.patch(`/investments/${id}/price`, { currentPrice }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['investments'] }),
    onError: err => toast.error(err.response?.data?.error || 'Erro ao atualizar cotação'),
  })
}

export function useDeleteInvestment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: id => api.delete(`/investments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['investments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success('Investimento removido')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao remover'),
  })
}

export function useAddOperation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ investmentId, ...data }) =>
      api.post(`/investments/${investmentId}/operations`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['investments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success('Operação registrada!')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao registrar operação'),
  })
}

export function useRemoveOperation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ investmentId, operationId }) =>
      api.delete(`/investments/${investmentId}/operations/${operationId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['investments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success('Operação removida')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao remover operação'),
  })
}

export function useAddDividend() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ investmentId, ...data }) =>
      api.post(`/investments/${investmentId}/dividends`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['investments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success('Provento registrado!')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao registrar provento'),
  })
}

export function useRemoveDividend() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ investmentId, dividendId }) =>
      api.delete(`/investments/${investmentId}/dividends/${dividendId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['investments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success('Provento removido')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao remover provento'),
  })
}
