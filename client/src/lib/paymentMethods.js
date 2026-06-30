import { Banknote, BriefcaseBusiness, CreditCard, Landmark, MoreHorizontal, PiggyBank } from 'lucide-react'

export const PAYMENT_METHOD_TYPES = {
  CHECKING: { label: 'Conta corrente', short: 'Conta', icon: Landmark, tone: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
  SAVINGS: { label: 'Poupanca', short: 'Poupanca', icon: PiggyBank, tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  CREDIT_CARD: { label: 'Cartao de credito', short: 'Cartao', icon: CreditCard, tone: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300' },
  INVESTMENT: { label: 'Investimento', short: 'Investimento', icon: BriefcaseBusiness, tone: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  CASH: { label: 'Dinheiro', short: 'Dinheiro', icon: Banknote, tone: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300' },
  OTHER: { label: 'Outro', short: 'Outro', icon: MoreHorizontal, tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
}

export function getPaymentMethodMeta(type) {
  return PAYMENT_METHOD_TYPES[type] || PAYMENT_METHOD_TYPES.OTHER
}
