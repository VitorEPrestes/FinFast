import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { TrendingUp, CheckCircle, XCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'

export default function VerifyEmailPage() {
  const { token } = useParams()
  const navigate = useNavigate()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['verify-email', token],
    queryFn: () => api.get(`/auth/verify-email/${token}`).then(r => r.data),
    enabled: Boolean(token),
    retry: false,
  })

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-sm text-center animate-fade-in">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl stat-gradient-purple mb-4 shadow-xl shadow-purple-500/20">
          <TrendingUp className="text-white" size={24} />
        </div>

        {isLoading && (
          <>
            <Loader2 size={32} className="mx-auto mb-4 animate-spin text-[var(--primary)]" />
            <h2 className="text-xl font-extrabold text-[var(--foreground)]">Verificando e-mail...</h2>
          </>
        )}

        {!isLoading && !isError && (
          <>
            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={32} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <h2 className="text-xl font-extrabold text-[var(--foreground)]">E-mail verificado!</h2>
            <p className="text-sm text-[var(--muted-foreground)] mt-2">{data?.message ?? 'Sua conta foi confirmada com sucesso.'}</p>
            <button onClick={() => navigate('/login')} className="btn-primary mt-6 w-full">Ir para o login</button>
          </>
        )}

        {isError && (
          <>
            <div className="w-16 h-16 bg-red-100 dark:bg-red-950/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <XCircle size={32} className="text-red-500" />
            </div>
            <h2 className="text-xl font-extrabold text-[var(--foreground)]">Link inválido</h2>
            <p className="text-sm text-[var(--muted-foreground)] mt-2">{error?.response?.data?.error ?? 'Este link de verificação expirou ou já foi usado.'}</p>
            <Link to="/login" className="mt-6 inline-flex items-center gap-2 text-sm text-[var(--primary)] font-semibold hover:underline">
              <ArrowLeft size={14} /> Voltar ao login
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
