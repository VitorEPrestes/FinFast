const prisma = require('../config/database')
const { getCreditCardSummary } = require('./creditCard.service')
const cache = require('../utils/cache')

function buildDateOrStatementFilter(start, end) {
  const dateRange = { gte: start, lte: end }
  return {
    account: { isActive: true, deletedAt: null },
    OR: [
      { account: { type: { not: 'CREDIT_CARD' } }, date: dateRange },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: { not: null }, creditCardStatement: { closingDate: dateRange } },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: null, date: dateRange },
    ],
  }
}

async function getCashflow(userId, months = 6) {
  const cacheKey = `cashflow:${userId}:${months}`
  const cached = cache.get(cacheKey)
  if (cached) return cached

  const result = []
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - i)
    const start = new Date(d.getFullYear(), d.getMonth(), 1)
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59)

    const agg = await prisma.transaction.groupBy({
      by: ['type'],
      where: { userId, deletedAt: null, isFuture: false, isTransfer: false, ...buildDateOrStatementFilter(start, end) },
      _sum: { amount: true },
    })
    result.push({
      month: start.toISOString().slice(0, 7),
      income: Number(agg.find(a => a.type === 'INCOME')?._sum.amount ?? 0),
      expense: Number(agg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0),
    })
  }

  cache.set(cacheKey, result)
  return result
}

async function getCategoryBreakdown(userId, type, startDate, endDate) {
  const whereDate = startDate && endDate
    ? buildDateOrStatementFilter(
        startDate instanceof Date ? startDate : new Date(startDate),
        endDate instanceof Date ? endDate : new Date(endDate),
      )
    : { account: { isActive: true, deletedAt: null } }
  const transactions = await prisma.transaction.findMany({
    where: {
      userId, type, deletedAt: null, isFuture: false, isTransfer: false, isAdjustment: false,
      ...whereDate,
    },
    include: { category: true },
  })

  const totalsByCategory = new Map()
  for (const tx of transactions) {
    const key = tx.categoryId
    if (!totalsByCategory.has(key)) {
      totalsByCategory.set(key, { category: tx.category, total: 0, count: 0 })
    }
    const entry = totalsByCategory.get(key)
    entry.total += Number(tx.amount)
    entry.count++
  }

  return Array.from(totalsByCategory.values()).sort((a, b) => b.total - a.total)
}

async function getMonthly(userId, month, year) {
  const cacheKey = `monthly:${userId}:${month}:${year}`
  const cached = cache.get(cacheKey)
  if (cached) return cached

  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 0, 23, 59, 59)

  const [agg, categories] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where: { userId, deletedAt: null, isFuture: false, isTransfer: false, isAdjustment: false, ...buildDateOrStatementFilter(start, end) },
      _sum: { amount: true },
      _count: true,
    }),
    getCategoryBreakdown(userId, 'EXPENSE', start, end),
  ])

  const income = Number(agg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
  const expense = Number(agg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
  const result = { income, expense, balance: income - expense, savingsRate: income > 0 ? Math.round((1 - expense / income) * 100) : 0, categories }

  cache.set(cacheKey, result)
  return result
}

async function getNetWorth(userId) {
  const cacheKey = `networth:${userId}`
  const cached = cache.get(cacheKey)
  if (cached) return cached

  const accounts = await prisma.account.findMany({
    where: { userId, deletedAt: null, isActive: true },
  })

  const nonCreditCards = accounts.filter(a => a.type !== 'CREDIT_CARD')
  const creditCards = accounts.filter(a => a.type === 'CREDIT_CARD')

  const accountIds = nonCreditCards.map(a => a.id)

  const [txAggregates, paymentAggregates, cardSummaries] = await Promise.all([
    accountIds.length > 0
      ? prisma.transaction.groupBy({
          by: ['accountId', 'type'],
          where: { accountId: { in: accountIds }, deletedAt: null, isPaid: true, isFuture: false },
          _sum: { amount: true },
        })
      : [],
    accountIds.length > 0
      ? prisma.creditCardPayment.groupBy({
          by: ['fromAccountId'],
          where: { fromAccountId: { in: accountIds }, userId },
          _sum: { amount: true },
        })
      : [],
    Promise.all(creditCards.map(cc => getCreditCardSummary(userId, cc))),
  ])

  let netWorth = 0
  let assets = 0
  let creditCardDebt = 0

  for (const acc of nonCreditCards) {
    const accTx = txAggregates.filter(a => a.accountId === acc.id)
    const income = Number(accTx.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
    const expense = Number(accTx.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
    const statementPayments = Number(
      paymentAggregates.find(p => p.fromAccountId === acc.id)?._sum.amount ?? 0
    )
    const balance = Number(acc.initialBalance) + income - expense - statementPayments
    assets += balance
    netWorth += balance
  }

  for (const summary of cardSummaries) {
    creditCardDebt += summary.totalDebt
    netWorth -= summary.totalDebt
  }

  const result = { netWorth, assets, creditCardDebt }
  cache.set(cacheKey, result)
  return result
}

async function getForecast(userId, months = 6) {
  const cacheKey = `forecast:${userId}:${months}`
  const cached = cache.get(cacheKey)
  if (cached) return cached

  const netWorthData = await getNetWorth(userId)
  let runningBalance = netWorthData.assets - netWorthData.creditCardDebt

  const now = new Date()
  const result = []

  for (let i = 0; i < months; i++) {
    const ref = new Date(now.getFullYear(), now.getMonth() + i, 1)
    const year = ref.getFullYear()
    const month = ref.getMonth() + 1
    const start = new Date(year, month - 1, 1)
    const end = new Date(year, month, 0, 23, 59, 59)

    const dateFilter = buildDateOrStatementFilter(start, end)

    const [futureTxs, installmentEntries, loanPayments, recurringRules] = await Promise.all([
      prisma.transaction.groupBy({
        by: ['type'],
        where: {
          userId, deletedAt: null, isFuture: true, isTransfer: false,
          date: { gte: start, lte: end },
        },
        _sum: { amount: true },
      }),
      prisma.installmentEntry.findMany({
        where: {
          isPaid: false,
          dueDate: { gte: start, lte: end },
          plan: { userId, deletedAt: null },
        },
        select: { amount: true },
      }),
      prisma.loanPayment.findMany({
        where: {
          isPaid: false,
          dueDate: { gte: start, lte: end },
          loan: { userId, deletedAt: null, status: 'ACTIVE' },
        },
        select: { amount: true },
      }),
      prisma.recurringRule.findMany({
        where: {
          userId, isActive: true,
          OR: [{ endDate: null }, { endDate: { gte: start } }],
          startDate: { lte: end },
        },
      }),
    ])

    let projectedIncome = Number(futureTxs.find(t => t.type === 'INCOME')?._sum.amount ?? 0)
    let projectedExpense = Number(futureTxs.find(t => t.type === 'EXPENSE')?._sum.amount ?? 0)

    for (const entry of installmentEntries) {
      projectedExpense += Number(entry.amount)
    }
    for (const payment of loanPayments) {
      projectedExpense += Number(payment.amount)
    }

    for (const rule of recurringRules) {
      const runs = countRecurringRunsInMonth(rule, year, month)
      if (runs > 0) {
        const amount = Number(rule.amount) * runs
        if (rule.type === 'INCOME') projectedIncome += amount
        else projectedExpense += amount
      }
    }

    runningBalance += projectedIncome - projectedExpense

    result.push({
      month,
      year,
      label: start.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
      projectedIncome,
      projectedExpense,
      projectedBalance: runningBalance,
    })
  }

  cache.set(cacheKey, result, 2 * 60 * 1000)
  return { currentBalance: netWorthData.netWorth, months: result }
}

function countRecurringRunsInMonth(rule, year, month) {
  const monthStart = new Date(year, month - 1, 1)
  const monthEnd = new Date(year, month, 0, 23, 59, 59)
  const ruleStart = new Date(rule.startDate)
  const ruleEnd = rule.endDate ? new Date(rule.endDate) : null

  if (ruleStart > monthEnd) return 0
  if (ruleEnd && ruleEnd < monthStart) return 0

  switch (rule.frequency) {
    case 'DAILY': {
      const start = ruleStart > monthStart ? ruleStart : monthStart
      const end = ruleEnd && ruleEnd < monthEnd ? ruleEnd : monthEnd
      return Math.max(0, Math.floor((end - start) / 86400000) + 1)
    }
    case 'WEEKLY':
      return Math.ceil(new Date(year, month, 0).getDate() / 7)
    case 'BIWEEKLY':
      return 2
    case 'MONTHLY':
      return 1
    case 'YEARLY':
      return ruleStart.getMonth() + 1 === month ? 1 : 0
    default:
      return 0
  }
}

module.exports = { getCashflow, getCategoryBreakdown, getMonthly, getNetWorth, getForecast }
