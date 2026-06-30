import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useCategories(type) {
  return useQuery({
    queryKey: ['categories', type],
    queryFn: () => api.get('/categories').then(r => type ? r.data.filter(c => c.type === type) : r.data),
    staleTime: 300_000,
  })
}

export function useCreateCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: data => api.post('/categories', data).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao criar categoria'),
  })
}

export function useUpdateCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/categories/${id}`, data).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao atualizar categoria'),
  })
}

export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: id => api.delete(`/categories/${id}`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao remover categoria'),
  })
}
