const prisma = require('../config/database')

function httpError(statusCode, message) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

function dateForDay(year, monthIndex, day, endOfDay = false) {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  const safeDay = Math.min(day, lastDay)
  return new Date(
    year,
    monthIndex,
    safeDay,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0
  )
}

function getStatementCycle(account, value = new Date()) {
  const closingDay = account.closingDay || 10
  const dueDay = account.dueDay || 15
  const date = new Date(value)
  let closingDate = dateForDay(date.getFullYear(), date.getMonth(), closingDay, true)

  if (date > closingDate) {
    closingDate = dateForDay(date.getFullYear(), date.getMonth() + 1, closingDay, true)
  }

  const previousClose = dateForDay(closingDate.getFullYear(), closingDate.getMonth() - 1, closingDay, true)
  const cycleStart = new Date(previousClose.getTime() + 1)

  let dueDate = dateForDay(closingDate.getFullYear(), closingDate.getMonth(), dueDay, false)
  if (dueDate <= closingDate) {
    dueDate = dateForDay(closingDate.getFullYear(), closingDate.getMonth() + 1, dueDay, false)
  }

  return { cycleStart, closingDate, dueDate }
}

function baseStatus(statement) {
  const now = new Date()
  if (now > statement.dueDate) return 'OVERDUE'
  if (now > statement.closingDate) return 'CLOSED'
  return 'OPEN'
}

function statusForStatement(statement, totalAmount, paidAmount) {
  const balanceDue = roundMoney(totalAmount - paidAmount)
  if (balanceDue <= 0 && totalAmount > 0) return 'PAID'
  return baseStatus(statement)
}

async function getCreditCardAccount(userId, accountId) {
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId, deletedAt: null, type: 'CREDIT_CARD' },
  })
  if (!account) throw httpError(404, 'Cartao de credito nao encontrado')
  return account
}

async function ensureStatementForDate(userId, account, date) {
  const cycle = getStatementCycle(account, date)
  return prisma.creditCardStatement.upsert({
    where: {
      accountId_cycleStart_closingDate: {
        accountId: account.id,
        cycleStart: cycle.cycleStart,
        closingDate: cycle.closingDate,
      },
    },
    create: {
      userId,
      accountId: account.id,
      cycleStart: cycle.cycleStart,
      closingDate: cycle.closingDate,
      dueDate: cycle.dueDate,
      status: baseStatus(cycle),
    },
    update: {
      dueDate: cycle.dueDate,
    },
  })
}

async function backfillStatementsForAccount(userId, account) {
  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      accountId: account.id,
      deletedAt: null,
      isFuture: false,
      creditCardStatementId: null,
    },
    select: { id: true, date: true },
    orderBy: { date: 'asc' },
  })

  for (const tx of transactions) {
    const statement = await ensureStatementForDate(userId, account, tx.date)
    await prisma.transaction.updateMany({
      where: { id: tx.id, userId, creditCardStatementId: null },
      data: { creditCardStatementId: statement.id },
    })
  }
}

async function getStatementTotals(statement) {
  const [txAgg, paymentsAgg] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where: {
        userId: statement.userId,
        accountId: statement.accountId,
        deletedAt: null,
        OR: [
          // inclui parcelas futuras vinculadas a esta fatura (planejadas)
          { creditCardStatementId: statement.id },
          {
            creditCardStatementId: null,
            isFuture: false,
            date: { gte: statement.cycleStart, lte: statement.closingDate },
          },
        ],
      },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.creditCardPayment.aggregate({
      where: { statementId: statement.id, userId: statement.userId },
      _sum: { amount: true },
    }),
  ])

  const income = Number(txAgg.find(item => item.type === 'INCOME')?._sum.amount ?? 0)
  const expense = Number(txAgg.find(item => item.type === 'EXPENSE')?._sum.amount ?? 0)
  const transactionCount = txAgg.reduce((sum, item) => sum + item._count, 0)
  const totalAmount = roundMoney(Math.max(expense - income, 0))
  const paidAmount = roundMoney(paymentsAgg._sum.amount ?? 0)
  const balanceDue = roundMoney(Math.max(totalAmount - paidAmount, 0))
  const status = statusForStatement(statement, totalAmount, paidAmount)

  return {
    totalIncome: roundMoney(income),
    totalExpenses: roundMoney(expense),
    totalAmount,
    paidAmount,
    balanceDue,
    transactionCount,
    status,
  }
}

async function enrichStatement(statement, includeDetails = false) {
  const [totals, payments, transactions] = await Promise.all([
    getStatementTotals(statement),
    includeDetails
      ? prisma.creditCardPayment.findMany({
          where: { statementId: statement.id, userId: statement.userId },
          include: { fromAccount: true },
          orderBy: { paymentDate: 'desc' },
        })
      : Promise.resolve(undefined),
    includeDetails
      ? prisma.transaction.findMany({
          where: {
            userId: statement.userId,
            accountId: statement.accountId,
            deletedAt: null,
            OR: [
              { creditCardStatementId: statement.id },
              {
                creditCardStatementId: null,
                isFuture: false,
                date: { gte: statement.cycleStart, lte: statement.closingDate },
              },
            ],
          },
          include: { category: true, account: true },
          orderBy: { date: 'desc' },
        })
      : Promise.resolve(undefined),
  ])

  return {
    ...statement,
    ...totals,
    ...(includeDetails ? { payments, transactions } : {}),
  }
}

async function refreshStatementStatus(statementId, userId) {
  const statement = await prisma.creditCardStatement.findFirst({ where: { id: statementId, userId } })
  if (!statement) return null
  const totals = await getStatementTotals(statement)
  return prisma.creditCardStatement.update({
    where: { id: statement.id },
    data: { status: totals.status },
  })
}

async function getCreditCardSummary(userId, account) {
  await backfillStatementsForAccount(userId, account)
  const currentStatement = await ensureStatementForDate(userId, account, new Date())
  const [txAgg, paymentAgg, current] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where: { userId, accountId: account.id, deletedAt: null, isFuture: false },
      _sum: { amount: true },
    }),
    prisma.creditCardPayment.aggregate({
      where: { userId, statement: { accountId: account.id } },
      _sum: { amount: true },
    }),
    enrichStatement(currentStatement),
  ])

  const income = Number(txAgg.find(item => item.type === 'INCOME')?._sum.amount ?? 0)
  const expense = Number(txAgg.find(item => item.type === 'EXPENSE')?._sum.amount ?? 0)
  const paid = Number(paymentAgg._sum.amount ?? 0)
  const totalDebt = roundMoney(Math.max(expense - income - paid, 0))
  const creditLimit = Number(account.creditLimit ?? 0)
  const availableLimit = roundMoney(creditLimit - totalDebt)
  const creditUsagePercent = creditLimit > 0 ? Math.min(Math.round((totalDebt / creditLimit) * 100), 999) : 0

  return {
    creditLimit,
    totalDebt,
    availableLimit,
    creditUsagePercent,
    overLimit: availableLimit < 0,
    currentStatement,
    currentStatementAmount: current.totalAmount,
    currentStatementPaid: current.paidAmount,
    currentStatementBalance: current.balanceDue,
    statementStartsAt: current.cycleStart,
    statementClosesAt: current.closingDate,
    statementDueAt: current.dueDate,
  }
}

async function listStatements(userId, accountId, options = {}) {
  const account = await getCreditCardAccount(userId, accountId)
  await backfillStatementsForAccount(userId, account)
  await ensureStatementForDate(userId, account, new Date())

  const statements = await prisma.creditCardStatement.findMany({
    where: { userId, accountId },
    orderBy: { closingDate: 'desc' },
    take: options.limit || 12,
  })

  return Promise.all(statements.map(statement => enrichStatement(statement, Boolean(options.includeDetails))))
}

async function getCurrentStatement(userId, accountId) {
  const account = await getCreditCardAccount(userId, accountId)
  await backfillStatementsForAccount(userId, account)
  const statement = await ensureStatementForDate(userId, account, new Date())
  return enrichStatement(statement, true)
}

async function listCardsOverview(userId) {
  const cards = await prisma.account.findMany({
    where: { userId, deletedAt: null, isActive: true, type: 'CREDIT_CARD' },
    orderBy: { createdAt: 'asc' },
  })

  const data = await Promise.all(cards.map(async account => ({
    ...account,
    ...(await getCreditCardSummary(userId, account)),
  })))

  return data
}

async function listStatementsByMonth(userId, year, month) {
  const monthStart = new Date(year, month - 1, 1)
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999)

  const cards = await prisma.account.findMany({
    where: { userId, deletedAt: null, isActive: true, type: 'CREDIT_CARD' },
  })

  for (const card of cards) {
    await ensureStatementForDate(userId, card, monthStart)
  }

  const statements = await prisma.creditCardStatement.findMany({
    where: {
      userId,
      closingDate: { gte: monthStart, lte: monthEnd },
      account: { deletedAt: null, isActive: true },
    },
    include: { account: true },
    orderBy: { dueDate: 'asc' },
  })

  return Promise.all(statements.map(s => enrichStatement(s)))
}

async function listDueStatements(userId, days = 30) {
  const cards = await prisma.account.findMany({
    where: { userId, deletedAt: null, isActive: true, type: 'CREDIT_CARD' },
  })

  for (const card of cards) {
    await backfillStatementsForAccount(userId, card)
    await ensureStatementForDate(userId, card, new Date())
  }

  const now = new Date()
  const end = new Date(now)
  end.setDate(end.getDate() + days)

  const statements = await prisma.creditCardStatement.findMany({
    where: {
      userId,
      dueDate: { lte: end },
      account: { deletedAt: null, isActive: true },
    },
    include: { account: true },
    orderBy: { dueDate: 'asc' },
  })

  const enriched = await Promise.all(statements.map(statement => enrichStatement(statement)))
  return enriched.filter(statement => statement.balanceDue > 0)
}

async function getStatementForUser(userId, statementId) {
  const statement = await prisma.creditCardStatement.findFirst({
    where: { id: statementId, userId },
    include: { account: true },
  })
  if (!statement || statement.account.type !== 'CREDIT_CARD' || statement.account.deletedAt) {
    throw httpError(404, 'Fatura nao encontrada')
  }
  return statement
}

async function createStatementPayment(userId, statementId, data) {
  const statement = await getStatementForUser(userId, statementId)
  const fromAccount = await prisma.account.findFirst({
    where: {
      id: data.fromAccountId,
      userId,
      deletedAt: null,
      isActive: true,
      type: { not: 'CREDIT_CARD' },
    },
  })
  if (!fromAccount) throw httpError(400, 'Selecione uma carteira ou conta valida para pagar a fatura')

  const totals = await getStatementTotals(statement)
  if (data.amount > totals.balanceDue) {
    throw httpError(400, 'O pagamento nao pode ser maior que o saldo da fatura')
  }

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.creditCardPayment.create({
      data: {
        userId,
        statementId: statement.id,
        fromAccountId: fromAccount.id,
        amount: data.amount,
        paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
        notes: data.notes,
      },
      include: { fromAccount: true, statement: { include: { account: true } } },
    })
    const newTotals = await getStatementTotals(statement)
    await tx.creditCardStatement.update({
      where: { id: statement.id },
      data: { status: newTotals.status },
    })
    return created
  })

  return payment
}

async function deleteStatementPayment(userId, paymentId) {
  const payment = await prisma.creditCardPayment.findFirst({
    where: { id: paymentId, userId },
  })
  if (!payment) throw httpError(404, 'Pagamento de fatura nao encontrado')

  await prisma.$transaction(async (tx) => {
    await tx.creditCardPayment.delete({ where: { id: payment.id } })
    const stmt = await tx.creditCardStatement.findFirst({ where: { id: payment.statementId, userId } })
    if (stmt) {
      const newTotals = await getStatementTotals(stmt)
      await tx.creditCardStatement.update({ where: { id: stmt.id }, data: { status: newTotals.status } })
    }
  })

  return { message: 'Pagamento de fatura removido' }
}

module.exports = {
  dateForDay,
  getStatementCycle,
  ensureStatementForDate,
  getCreditCardSummary,
  listCardsOverview,
  listStatements,
  getCurrentStatement,
  listDueStatements,
  listStatementsByMonth,
  createStatementPayment,
  deleteStatementPayment,
  getStatementForUser,
}
