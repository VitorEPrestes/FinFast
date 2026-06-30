const prisma = require('../config/database')

function buildDateOrStatementFilter(start, end) {
  const dateRange = { gte: start, lte: end }
  return {
    OR: [
      { account: { type: { not: 'CREDIT_CARD' } }, date: dateRange },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: { not: null }, creditCardStatement: { closingDate: dateRange } },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: null, date: dateRange },
    ],
  }
}

async function checkBudgetAlert(userId, categoryId, transactionDate) {
  const ref = transactionDate ? new Date(transactionDate) : new Date()
  const month = ref.getMonth() + 1
  const year = ref.getFullYear()

  const budget = await prisma.budget.findUnique({
    where: { userId_categoryId_month_year: { userId, categoryId, month, year } },
    include: { category: true },
  })
  if (!budget) return

  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 0, 23, 59, 59)

  const spent = await prisma.transaction.aggregate({
    where: { userId, categoryId, type: 'EXPENSE', deletedAt: null, isFuture: false, ...buildDateOrStatementFilter(start, end) },
    _sum: { amount: true },
  })

  const spentAmount = Number(spent._sum.amount ?? 0)
  const percentage = Math.round((spentAmount / Number(budget.limitAmount)) * 100)

  if (percentage >= budget.alertAt) {
    const tag = `budget:${categoryId}:${year}:${month}`
    const existing = await prisma.notification.findFirst({
      where: {
        userId,
        type: 'BUDGET_ALERT',
        createdAt: { gte: start },
        metadata: { path: ['categoryId'], equals: categoryId },
      },
    })
    if (existing) {
      await prisma.notification.update({
        where: { id: existing.id },
        data: {
          message: `Você usou ${percentage}% do orçamento de ${budget.category.name} este mês.`,
          metadata: { categoryId, percentage, spent: spentAmount, limit: Number(budget.limitAmount), tag },
          isRead: false,
        },
      })
    } else {
      try {
        await prisma.notification.create({
          data: {
            userId,
            type: 'BUDGET_ALERT',
            title: `Alerta de orçamento: ${budget.category.name}`,
            message: `Você usou ${percentage}% do orçamento de ${budget.category.name} este mês.`,
            metadata: { categoryId, percentage, spent: spentAmount, limit: Number(budget.limitAmount), tag },
          },
        })
      } catch (err) {
        if (err.code !== 'P2002') throw err
      }
    }
  }
}

async function getBudgetStatus(userId, targetMonth, targetYear) {
  const now = new Date()
  const month = targetMonth || now.getMonth() + 1
  const year = targetYear || now.getFullYear()

  const budgets = await prisma.budget.findMany({
    where: { userId, month, year },
    include: { category: true },
  })

  if (budgets.length === 0) return []

  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 0, 23, 59, 59)

  const categoryIds = budgets.map(b => b.categoryId)
  const spentByCategory = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: {
      userId,
      categoryId: { in: categoryIds },
      type: 'EXPENSE',
      deletedAt: null,
      isPaid: true,
      isFuture: false,
      isAdjustment: false,
      ...buildDateOrStatementFilter(start, end),
    },
    _sum: { amount: true },
  })

  const spentMap = Object.fromEntries(
    spentByCategory.map(s => [s.categoryId, Number(s._sum.amount ?? 0)])
  )

  return budgets.map(b => {
    const spentAmount = spentMap[b.categoryId] ?? 0
    const limit = Number(b.limitAmount)
    const percentage = limit > 0 ? Math.round((spentAmount / limit) * 100) : 0
    const status = percentage >= 100 ? 'exceeded' : percentage >= b.alertAt ? 'warning' : 'ok'
    return { ...b, spent: spentAmount, percentage, status }
  })
}

module.exports = { checkBudgetAlert, getBudgetStatus }
