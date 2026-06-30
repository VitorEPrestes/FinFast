import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useGoals() {
  return useQuery({
    queryKey: ['goals'],
    queryFn: () => api.get('/goals', { params: { limit: 50 } }).then(r => r.data.goals ?? r.data),
    staleTime: 120_000,
  })
}

export function useGoal(id) {
  return useQuery({
    queryKey: ['goals', id],
    queryFn: () => api.get(`/goals/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 120_000,
  })
}

export function useCreateGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: data => api.post('/goals', data).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao criar meta'),
  })
}

export function useAddContribution() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ goalId, ...data }) => api.post(`/goals/${goalId}/contributions`, data).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao adicionar aporte'),
  })
}

export function useDeleteGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: id => api.delete(`/goals/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao remover meta'),
  })
}
