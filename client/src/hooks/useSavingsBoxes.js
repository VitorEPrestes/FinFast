import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useSavingsBoxes() {
  return useQuery({
    queryKey: ['savings-boxes'],
    queryFn: () => api.get('/savings-boxes').then(r => r.data),
    staleTime: 60_000,
  })
}

export function useSavingsBox(id) {
  return useQuery({
    queryKey: ['savings-boxes', id],
    queryFn: () => api.get(`/savings-boxes/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 60_000,
  })
}

export function useCreateSavingsBox() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: data => api.post('/savings-boxes', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['savings-boxes'] })
      toast.success('Caixinha criada!')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao criar caixinha'),
  })
}

export function useUpdateSavingsBox() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/savings-boxes/${id}`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['savings-boxes'] })
      toast.success('Caixinha atualizada!')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao atualizar caixinha'),
  })
}

export function useDeleteSavingsBox() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: id => api.delete(`/savings-boxes/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['savings-boxes'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast.success('Caixinha removida')
    },
    onError: err => toast.error(err.response?.data?.error || 'Erro ao remover caixinha'),
  })
}
