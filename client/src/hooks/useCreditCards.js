import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export function useCreditCardsOverview() {
  return useQuery({
    queryKey: ['credit-cards', 'overview'],
    queryFn: () => api.get('/credit-cards/overview').then(r => r.data),
    staleTime: 30_000,
  })
}

export function useCreditCardStatements(accountId, params = {}) {
  return useQuery({
    queryKey: ['credit-cards', accountId, 'statements', params],
    enabled: Boolean(accountId),
    queryFn: () => api.get(`/credit-cards/${accountId}/statements`, { params }).then(r => r.data),
    staleTime: 30_000,
  })
}

export function useCurrentCreditCardStatement(accountId) {
  return useQuery({
    queryKey: ['credit-cards', accountId, 'current-statement'],
    enabled: Boolean(accountId),
    queryFn: () => api.get(`/credit-cards/${accountId}/statements/current`).then(r => r.data),
    staleTime: 30_000,
  })
}

export function useDueCreditCardStatements(days = 30) {
  return useQuery({
    queryKey: ['credit-cards', 'due', days],
    queryFn: () => api.get('/credit-cards/due', { params: { days } }).then(r => r.data),
    staleTime: 30_000,
  })
}

export function useCreditCardStatementsByMonth(year, month) {
  return useQuery({
    queryKey: ['credit-cards', 'statements-by-month', year, month],
    enabled: Boolean(year && month),
    queryFn: () => api.get('/credit-cards/statements/by-month', { params: { year, month } }).then(r => r.data),
    staleTime: 60_000,
  })
}

export function usePayCreditCardStatement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ statementId, ...data }) => api.post(`/credit-cards/statements/${statementId}/payments`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['reports-networth'] })
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao pagar fatura'),
  })
}

export function useDeleteCreditCardPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: paymentId => api.delete(`/credit-cards/payments/${paymentId}`).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['credit-cards'] })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['reports-networth'] })
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Erro ao remover pagamento'),
  })
}
