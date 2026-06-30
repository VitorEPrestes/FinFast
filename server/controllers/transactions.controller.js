const { z } = require('zod')
const prisma = require('../config/database')
const { checkBudgetAlert } = require('../services/budget.service')
const { ensureStatementForDate } = require('../services/creditCard.service')
const { invalidateForUser } = require('../utils/cache')
const { buildDateOrStatementFilter, queryDate } = require('../utils/filters')

const schema = z.object({
  accountId: z.string(),
  categoryId: z.string(),
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z.number().positive(),
  description: z.string().max(500).optional(),
  notes: z.string().max(1000).optional(),
  date: z.string().datetime(),
  tags: z.array(z.string().max(30)).max(10).default([]),
  currency: z.string().length(3).default('BRL'),
  isFuture: z.boolean().default(false),
  isPaid: z.boolean().default(true),
  isTransfer: z.boolean().default(false),
  reminderDate: z.string().datetime().optional().nullable(),
  creditCardStatementId: z.string().optional().nullable(),
  savingsBoxId: z.string().optional().nullable(),
})

function buildBeforeDateFilter(date) {
  if (!date) return {}
  return {
    OR: [
      { account: { type: { not: 'CREDIT_CARD' } }, date: { lt: date } },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: { not: null }, creditCardStatement: { closingDate: { lt: date } } },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: null, date: { lt: date } },
    ],
  }
}

async function getOwnedAccount(userId, accountId) {
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId, deletedAt: null, isActive: true },
  })
  if (!account) {
    const err = new Error('Carteira ou cartao nao encontrado')
    err.statusCode = 404
    throw err
  }
  return account
}

async function validateCategory(userId, categoryId, type) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId, type },
  })
  if (!category) {
    const err = new Error('Categoria nao encontrada para este tipo de transacao')
    err.statusCode = 404
    throw err
  }
}

async function resolveCreditCardStatementId(userId, accountId, date, account = null) {
  const ownedAccount = account || await getOwnedAccount(userId, accountId)
  if (ownedAccount.type !== 'CREDIT_CARD') return null
  const statement = await ensureStatementForDate(userId, ownedAccount, date)
  return statement.id
}

async function validateCreditCardStatement(userId, accountId, statementId) {
  const statement = await prisma.creditCardStatement.findFirst({
    where: { id: statementId, accountId, userId },
  })
  if (!statement) {
    const err = new Error('Fatura nao encontrada para este cartao')
    err.statusCode = 404
    throw err
  }
}

async function list(req, res, next) {
  try {
    const { type, categoryId, accountId, startDate, endDate, isFuture, isPaid, tags } = req.query
    const parsedTags = typeof tags === 'string'
      ? tags.split(',').map(tag => tag.trim()).filter(Boolean)
      : []
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1))
    const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit) || 50)))
    const parsedStartDate = queryDate(startDate)
    const parsedEndDate = queryDate(endDate, true)
    const where = {
      userId: req.userId,
      deletedAt: null,
      ...(type && { type }),
      ...(categoryId && { categoryId }),
      ...(accountId && { accountId }),
      ...(isFuture !== undefined && isFuture !== '' && { isFuture: isFuture === 'true' }),
      ...(isPaid !== undefined && isPaid !== '' && { isPaid: isPaid === 'true' }),
      ...buildDateOrStatementFilter(parsedStartDate, parsedEndDate),
      ...(parsedTags.length > 0 && { tags: { hasSome: parsedTags } }),
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: { category: true, account: true, creditCardStatement: true, savingsBox: true },
        orderBy: { date: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.transaction.count({ where }),
    ])

    res.json({ transactions, total, page, pages: Math.ceil(total / limit) })
  } catch (err) { next(err) }
}

async function summary(req, res, next) {
  try {
    const { startDate, endDate, accountId, includeFuture } = req.query
    const parsedStartDate = queryDate(startDate)
    const parsedEndDate = queryDate(endDate, true)
    const baseWhere = {
      userId: req.userId,
      deletedAt: null,
      isTransfer: false,
      ...(accountId && { accountId }),
      ...buildDateOrStatementFilter(parsedStartDate, parsedEndDate),
    }

    const carryOverBaseWhere = {
      userId: req.userId,
      deletedAt: null,
      isTransfer: false,
      isFuture: false,
      ...(accountId && { accountId }),
      ...buildBeforeDateFilter(parsedStartDate),
    }

    const [confirmedAgg, confirmedWithAdjAgg, pendingAgg, plannedAgg, carryOverAgg] = await Promise.all([
      // Receitas/despesas sem ajustes (para exibição)
      prisma.transaction.groupBy({
        by: ['type'],
        where: { ...baseWhere, isFuture: false, isAdjustment: false },
        _sum: { amount: true },
      }),
      // Com ajustes (para cálculo de saldo cumulativo)
      prisma.transaction.groupBy({
        by: ['type'],
        where: { ...baseWhere, isFuture: false },
        _sum: { amount: true },
      }),
      prisma.transaction.groupBy({
        by: ['type'],
        where: { ...baseWhere, isPaid: false, isFuture: false, isAdjustment: false },
        _sum: { amount: true },
      }),
      includeFuture === 'true'
        ? prisma.transaction.groupBy({
            by: ['type'],
            where: { ...baseWhere, isFuture: true },
            _sum: { amount: true },
          })
        : Promise.resolve([]),
      parsedStartDate
        ? prisma.transaction.groupBy({
            by: ['type'],
            where: carryOverBaseWhere,
            _sum: { amount: true },
          })
        : Promise.resolve([]),
    ])

    const income = Number(confirmedAgg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
    const expense = Number(confirmedAgg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
    const adjustedIncome = Number(confirmedWithAdjAgg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
    const adjustedExpenses = Number(confirmedWithAdjAgg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
    const pendingIncome = Number(pendingAgg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
    const pendingExpenses = Number(pendingAgg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
    const plannedIncome = Number(plannedAgg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
    const plannedExpenses = Number(plannedAgg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
    const carryOverIncome = Number(carryOverAgg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
    const carryOverExpense = Number(carryOverAgg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
    const carryOver = carryOverIncome - carryOverExpense

    res.json({
      totalIncome: income,
      totalExpenses: expense,
      adjustedIncome,
      adjustedExpenses,
      balance: income - expense,
      pendingIncome,
      pendingExpenses,
      plannedIncome,
      plannedExpenses,
      carryOver,
      projectedBalance: income + plannedIncome - expense - plannedExpenses,
    })
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const [account] = await Promise.all([
      getOwnedAccount(req.userId, data.accountId),
      validateCategory(req.userId, data.categoryId, data.type),
    ])
    const date = new Date(data.date)
    let creditCardStatementId
    if (data.isFuture || account.type !== 'CREDIT_CARD') {
      creditCardStatementId = null
    } else if (data.creditCardStatementId) {
      await validateCreditCardStatement(req.userId, account.id, data.creditCardStatementId)
      creditCardStatementId = data.creditCardStatementId
    } else {
      creditCardStatementId = await resolveCreditCardStatementId(req.userId, data.accountId, date, account)
    }
    const tx = await prisma.transaction.create({
      data: {
        ...data,
        userId: req.userId,
        date,
        creditCardStatementId,
        reminderDate: data.reminderDate ? new Date(data.reminderDate) : null,
      },
      include: { category: true, account: true, creditCardStatement: true, savingsBox: true },
    })
    invalidateForUser(req.userId)
    if (tx.type === 'EXPENSE' && !tx.isFuture) {
      checkBudgetAlert(req.userId, tx.categoryId, tx.creditCardStatement?.closingDate || tx.date).catch(console.error)
    }
    res.status(201).json(tx)
  } catch (err) { next(err) }
}

async function getOne(req, res, next) {
  try {
    const tx = await prisma.transaction.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
      include: { category: true, account: true, creditCardStatement: true, savingsBox: true },
    })
    if (!tx) return res.status(404).json({ error: 'Transacao nao encontrada' })
    res.json(tx)
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = schema.partial().parse(req.body)
    if (data.date) data.date = new Date(data.date)
    if (data.reminderDate) data.reminderDate = new Date(data.reminderDate)
    const existing = await prisma.transaction.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (!existing) return res.status(404).json({ error: 'Transacao nao encontrada' })

    const nextAccountId = data.accountId || existing.accountId
    const nextType = data.type || existing.type
    const nextCategoryId = data.categoryId || existing.categoryId
    const nextDate = data.date || existing.date
    const account = await getOwnedAccount(req.userId, nextAccountId)
    await validateCategory(req.userId, nextCategoryId, nextType)
    const nextIsFuture = data.isFuture !== undefined ? data.isFuture : existing.isFuture
    const incomingStatementId = data.creditCardStatementId
    if (nextIsFuture || account.type !== 'CREDIT_CARD') {
      data.creditCardStatementId = null
    } else if (incomingStatementId) {
      await validateCreditCardStatement(req.userId, account.id, incomingStatementId)
    } else {
      data.creditCardStatementId = await resolveCreditCardStatementId(req.userId, nextAccountId, nextDate, account)
    }

    const result = await prisma.transaction.updateMany({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
      data,
    })

    const tx = await prisma.transaction.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
      include: { category: true, account: true, creditCardStatement: true, savingsBox: true },
    })
    invalidateForUser(req.userId)
    if (tx && tx.type === 'EXPENSE' && !tx.isFuture) {
      checkBudgetAlert(req.userId, tx.categoryId, tx.creditCardStatement?.closingDate || tx.date).catch(console.error)
    }
    res.json(tx)
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    const result = await prisma.transaction.updateMany({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
      data: { deletedAt: new Date() },
    })
    if (!result.count) return res.status(404).json({ error: 'Transacao nao encontrada' })
    invalidateForUser(req.userId)
    res.json({ message: 'Transacao removida' })
  } catch (err) { next(err) }
}

module.exports = { list, summary, create, getOne, update, remove }
